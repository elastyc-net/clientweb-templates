const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'../packages/reference-chrome/1.1.3/components/chrome-navigation.json'),'utf8'));
for(const key of ['guest-auth-links','registration-url','registration-label'])assert.deepEqual(d.settingsSchema.properties[key].default,d.settingsDefaults[key],'Server compiler receives the same default for '+key);
const script=d.scripts.find(s=>s.name==='guest-entry.js').content;
(async()=>{for(const enabled of [true,false]){
 const html=d.htmlContent.replace(/\{\{setting:guest-auth-links\}\}/g,String(enabled)).replace(/\{\{setting:account-url\}\}/g,'/nalog').replace(/\{\{setting:registration-url\}\}/g,'/nalog?elastyc_registration=1').replace(/\{\{setting:registration-label\}\}/g,'Registracija');
 const dom=new JSDOM('<header data-wf-header>'+html+'</header>',{url:'https://forms.example.invalid/megapod',runScripts:'outside-only'}),w=dom.window;
 try{let reads=0;w.fetch=()=>{reads++;throw Error('Duplicate profile read');};
  const nav=w.document.querySelector('nav'),avatar=nav.querySelector('[data-wfmenu-avatar]');w.document.querySelector('header').append(avatar);
  w.eval(script);w.eval(script);const top=nav.querySelector('[data-wfmenu-guest-auth-top]'),register=nav.querySelector('[data-wfmenu-register-drawer]');
  assert.equal(top.hidden,!enabled);assert.equal(register.hidden,!enabled);assert.equal(new URL(register.href).searchParams.get('elastyc_registration'),'1');
  if(enabled){avatar.hidden=false;await new Promise(r=>setTimeout(r,0));assert(top.hidden&&register.hidden);
   w.dispatchEvent(new w.CustomEvent('elastyc:commerce-auth-changed'));await new Promise(r=>setTimeout(r,0));assert(top.hidden&&register.hidden&&avatar.hidden);
   w.dispatchEvent(new w.CustomEvent('elastyc:commerce-profile',{detail:{authenticated:false}}));assert(!top.hidden&&!register.hidden);
   w.dispatchEvent(new w.CustomEvent('elastyc:commerce-profile',{detail:{authenticated:true}}));assert(top.hidden&&register.hidden);}
  assert.equal(reads,0);
 }finally{dom.window.close();}
}assert.equal(d.settingsDefaults['guest-auth-links'],false);console.log('PASS guest entry: moved avatar, registration, identity changes, no extra reads and opt-in compatibility');})().catch(e=>{console.error(e);process.exitCode=1;});
