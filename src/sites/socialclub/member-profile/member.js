(function () {
  'use strict';
  function decode(value) { try { return JSON.parse(decodeURIComponent(Array.prototype.map.call(atob(value.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2); }).join(''))); } catch (_) { return null; } }
  document.querySelectorAll('[data-club-app]').forEach(function (app) {
    if (app.dataset.clubReady) return;
    app.dataset.clubReady = 'true';
    var host = app.closest('.wf-instance') || app;
    var current = null, pendingId = '', loading = false, profile=null, profileCsrf='', needsProfile=false, savingProfile=false;
    function text(key, value) { app.querySelectorAll('[data-club-' + key + ']').forEach(function (node) { node.textContent = value; }); }
    function money(value) { return value === '' || value == null || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('sr-RS', {style:'currency', currency:'RSD', maximumFractionDigits:2}).format(Number(value)); }
    function select(tab, focus) {
      if (['home','card','wallet','invites','profile'].indexOf(tab) < 0) tab = 'home';
      if(needsProfile)tab='profile';
      app.querySelectorAll('[data-club-panel]').forEach(function (panel) { panel.hidden = panel.dataset.clubPanel !== tab; });
      app.querySelectorAll('[data-club-tab]').forEach(function (button) { if (button.dataset.clubTab === tab) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
      if (focus) { app.querySelector('.club-main').focus({preventScroll:true}); window.scrollTo({top:0, behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); }
    }
    app.querySelectorAll('[data-club-tab],[data-club-go]').forEach(function (button) { button.addEventListener('click', function () { select(button.dataset.clubTab || button.dataset.clubGo, true); }); });
    function node(tag, value, className) { var element = document.createElement(tag); if (value != null) element.textContent = value; if (className) element.className = className; return element; }
    function list(key, items, empty, make) { var container = app.querySelector('[data-club-' + key + ']'); container.replaceChildren(); if (!items.length) container.append(node('p', empty, 'club-empty')); else items.forEach(function (item) { container.append(make(item)); }); }
    function row(title, detail, value, sub) { var item=node('div',null,'club-row'), left=node('div'),right=node('div',null,'club-row__right');left.append(node('strong',title),node('small',detail));right.append(node('strong',value),node('small',sub));item.append(left,right);return item; }
    function qr(value) {
      var target = app.querySelector('[data-club-qr]'); target.replaceChildren();
      if (!value) { target.append(node('p', 'QR kod će biti dostupan kada članstvo bude odobreno.')); return; }
      try {
        if (typeof qrcode !== 'function') throw new Error('QR unavailable');
        var code = qrcode(0, 'M'); code.addData(value); code.make();
        var size=code.getModuleCount(),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path'),background=document.createElementNS(ns,'rect'),d='';
        svg.setAttribute('viewBox','0 0 '+(size+8)+' '+(size+8));svg.setAttribute('role','img');svg.setAttribute('aria-label','QR kod tvoje članske kartice');svg.setAttribute('shape-rendering','crispEdges');
        background.setAttribute('width','100%');background.setAttribute('height','100%');background.setAttribute('fill','#fff');svg.append(background);
        for(var y=0;y<size;y++)for(var x=0;x<size;x++)if(code.isDark(y,x))d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
        path.setAttribute('d',d);path.setAttribute('fill','#111');svg.append(path);target.append(svg);
      } catch (_) { target.append(node('p', 'QR nije moguće prikazati. Pokaži osoblju broj člana: ' + (current['member-number'] || '—'))); }
    }
    var profileForm=app.querySelector('[data-club-profile-form]'), profileStatus=app.querySelector('[data-club-profile-status]');
    var profileUrl='/webcomp/process-api.php?http=1&proces=socialclubmembers&component=member_profile';
    function profileRequest(options){
      return fetch(profileUrl,Object.assign({credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}},options||{})).then(function(response){return response.json().then(function(payload){if(!response.ok||!payload.ok)throw new Error(payload.error||'Profil nije dostupan. Pokušaj ponovo.');return payload;});});
    }
    function paintProfile(data,preview){
      profile=data;needsProfile=!data.complete&&data.editable;
      var year=profileForm.elements.namedItem('birthYear'), sex=profileForm.elements.namedItem('sex'), music=app.querySelector('[data-club-profile-music]');
      year.min=String(data.yearMin||1900);year.max=String(data.yearMax||new Date().getFullYear());year.value=data.values.birthYear||'';
      sex.replaceChildren(new Option('Izaberi',''));(data.options.sex||[]).forEach(function(value){sex.append(new Option(({Muski:'Muški',Zenski:'Ženski'})[value]||value,value));});sex.value=data.values.sex||'';
      music.replaceChildren();(data.options.music||[]).forEach(function(value){var label=node('label'),input=node('input');input.type='checkbox';input.name='music';input.value=value;input.checked=data.values.music.indexOf(value)>=0;label.append(input,node('span',value));music.append(label);});
      if(!music.children.length)music.append(node('p','Ponuda muzike se učitava iz podešavanja članstva nakon prijave.'));
      Array.from(profileForm.elements).forEach(function(control){control.disabled=preview||!data.editable;});
      app.querySelector('[data-club-profile-back]').hidden=!data.complete;
      app.querySelector('[data-club-content]').hidden=false;
      if(data.message){var notice=app.querySelector('[data-club-notice]');notice.hidden=false;notice.textContent=data.message;}
      if(needsProfile||preview)select('profile',false);
    }
    function loadProfile(data){
      if(data.state==='preview'){
        paintProfile({values:{birthYear:0,sex:'',music:[]},options:{sex:[],music:[]},complete:false,editable:false},true);return;
      }
      if(['active','pending','inactive'].indexOf(data.state)<0)return;
      if(window.parent!==window||host.dataset.wfProviderPreview)return;
      app.querySelector('[data-club-content]').hidden=true;
      profileRequest().then(function(payload){profileCsrf=payload.csrf;paintProfile(payload.profile,false);}).catch(fail);
    }
    app.querySelector('[data-club-profile-back]').addEventListener('click',function(){select('home',true);});
    profileForm.addEventListener('submit',function(event){
      event.preventDefault();if(savingProfile||!profile||!profile.editable||window.parent!==window)return;
      if(!profileForm.reportValidity())return;
      var values={birthYear:Number(profileForm.elements.namedItem('birthYear').value),sex:profileForm.elements.namedItem('sex').value,music:Array.from(profileForm.querySelectorAll('input[name="music"]:checked')).map(function(input){return input.value;})};
      if(!values.music.length){profileStatus.textContent='Izaberi najmanje jedan pravac muzike.';return;}
      savingProfile=true;profileStatus.textContent='Snimanje…';Array.from(profileForm.elements).forEach(function(control){control.disabled=true;});
      profileRequest({method:'POST',headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-Token':profileCsrf},body:JSON.stringify(values)}).then(function(payload){
        savingProfile=false;profileCsrf=payload.csrf;paintProfile(payload.profile,false);profileStatus.textContent='Profil je sačuvan.';select('home',true);
      }).catch(function(error){savingProfile=false;Array.from(profileForm.elements).forEach(function(control){control.disabled=false;});profileStatus.textContent=error.message;});
    });
    function paint(data) {
      if (!data || typeof data.state !== 'string') { fail(); return; }
      current=data;loading=false;app.setAttribute('aria-busy','false');app.querySelector('[data-club-loading]').hidden=true;app.querySelector('[data-club-error]').hidden=true;app.querySelector('[data-club-content]').hidden=false;
      var active=data.state==='active', name=data.name||'', first=name.split(/\s+/)[0]||'', status=active?'Aktivan član':data.state==='pending'?'Čeka odobrenje':data.state==='inactive'?'Neaktivno članstvo':data.state==='preview'?'Pregled komponente':'Članstvo u obradi';
      text('greeting',first?', '+first:'');text('name',name||'—');text('card-name',name||'Članska kartica');text('number',data['member-number']||'—');text('card-number',data['member-number']||'—');text('status',status);text('summary-status',status);text('initials',name?name.split(/\s+/).filter(Boolean).slice(0,2).map(function (part) { return part[0]; }).join('').toUpperCase():'AK');
      app.querySelector('[data-club-status]').dataset.active=String(active);
      var messages={preview:'Ovo je pregled izgleda komponente. Lični podaci, kartica i stanje prikazuju se samo prijavljenom članu.',pending:'Tvoja registracija je potvrđena. Zahtev za članstvo čeka odobrenje kluba. Kartica i pogodnosti biće dostupne kada članstvo postane aktivno.',inactive:'Tvoje članstvo trenutno nije aktivno. Za više informacija obrati se osoblju kluba.',unlinked:'Tvoj nalog je prijavljen. Povezivanje sa članstvom još nije završeno. Osoblje kluba može da proveri tvoj zahtev.',review:'Pronađeno je više povezanih članstava. Osoblje kluba treba da proveri evidenciju pre prikaza kartice.'};
      var notice=app.querySelector('[data-club-notice]');notice.hidden=active;notice.textContent=messages[data.state]||'Članstvo trenutno nije dostupno.';
      text('balance',active?money(data.balance):'—');text('wallet-balance',active?money(data.balance):'—');text('quota',active?String(data['invitations-remaining'])+' / '+String(data['invitations-allowed']):'—');
      text('code',active&&data['invitation-code']?data['invitation-code']:'—');text('invite-help',!active?'Pozivnice su dostupne aktivnim članovima.':!data['invitation-code']?'Kod pozivnice još nije dodeljen.':'Kod povezuje potvrđenu pozivnicu sa tvojim članstvom. Klupska pravila proveravaju primaoca i raspoloživu kvotu.');
      app.querySelector('[data-club-copy]').disabled=!(active&&data['invitation-code']&&data['invitations-remaining']>0);text('copy-status','');
      var invitations=active&&Array.isArray(data.invitations)?data.invitations:[],transactions=active&&Array.isArray(data.transactions)?data.transactions:[];
      text('invite-count',active?String(data['invitations-remaining'])+' preostalo':'');
      list('transactions',transactions,active?'Još nema evidentiranih transakcija.':'Promet je dostupan nakon odobrenja članstva.',function (tx) { return row(tx.type||'Transakcija',tx.date||'',money(tx.amount),tx.reference||''); });
      list('invitations',invitations,active?'Još nema evidentiranih pozivnica.':'Pozivnice su dostupne nakon odobrenja članstva.',function (invite) { return row(invite.name||invite.email||'Pozivnica',invite.email||'',invite.status||'U obradi',invite.joined?'Članstvo povezano':invite.number||''); });
      qr(active?data['qr-code']:'');
      loadProfile(data);
    }
    function fail() { loading=false;current=null;app.setAttribute('aria-busy','false');app.querySelector('[data-club-loading]').hidden=true;app.querySelector('[data-club-content]').hidden=true;app.querySelector('[data-club-error]').hidden=false; }
    function load() {
      if(loading)return;loading=true;app.setAttribute('aria-busy','true');app.querySelector('[data-club-error]').hidden=true;app.querySelector('[data-club-content]').hidden=true;app.querySelector('[data-club-loading]').hidden=false;
      var preview=decode(host.dataset.wfProviderPreview||'');if(preview){paint(preview);return;}
      if(host.dataset.wfProviderPreviewError){fail();return;}
      if(window.parent!==window){pendingId='club'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);window.parent.postMessage({type:'elastyc-webfront-catalog-provider-v1',pageKey:host.dataset.wfPage||'',instanceKey:host.dataset.wfInstance||'',input:{},requestId:pendingId},'*');return;}
      var url=host.dataset.wfProviderUrl,binding=host.dataset.wfProviderInput;if(!url||!binding){fail();return;}
      var request=new URL(url,window.location.href);
      request.searchParams.set('wf_input',binding);
      var release=document.body.getAttribute('data-release');
      if(request.searchParams.get('channel')==='candidate'&&release)request.searchParams.set('release',release);
      url=request.toString();
      fetch(url,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}}).then(function(response){if(!response.ok)throw new Error('Membership unavailable');return response.json();}).then(function(payload){paint(payload.data);}).catch(fail);
    }
    window.addEventListener('message',function(event){var data=event.data;if(event.source!==window.parent||window.parent===window||!data||data.type!=='elastyc-webfront-catalog-provider-result-v1'||data.requestId!==pendingId||data.instanceKey!==host.dataset.wfInstance)return;pendingId='';if(data.ok)paint(data.data);else fail();});
    app.querySelector('[data-club-retry]').addEventListener('click',load);
    app.querySelector('[data-club-copy]').addEventListener('click',function(){if(!current||current.state!=='active'||!current['invitation-code'])return;var status=app.querySelector('[data-club-copy-status]');if(!navigator.clipboard){status.textContent='Označi i kopiraj prikazani kod.';return;}navigator.clipboard.writeText(current['invitation-code']).then(function(){status.textContent='Kod je kopiran.';}).catch(function(){status.textContent='Kopiranje nije uspelo. Označi i kopiraj prikazani kod.';});});
    select('home',false);load();
  });
})();
