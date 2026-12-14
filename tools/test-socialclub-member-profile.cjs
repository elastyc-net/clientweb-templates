const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require(require.resolve('jsdom',{paths:[process.argv[2]||'/private/tmp/megapod-badge-tools']}));
const root=path.join(__dirname,'../src/sites/socialclub/member-profile');
const dom=new JSDOM('<div class="wf-instance" data-wf-provider-url="/page.php?wf_provider=1" data-wf-provider-input="binding">'+fs.readFileSync(path.join(root,'member.html'),'utf8')+'</div>',{url:'https://fixture.invalid/moj-klub',runScripts:'outside-only'}),w=dom.window,requests=[];
w.fetch=(url,options)=>new Promise(resolve=>requests.push({url,options,resolve}));w.scrollTo=()=>{};w.matchMedia=()=>({matches:true});
w.eval(fs.readFileSync(path.join(root,'member.js'),'utf8'));
async function flush(){for(let i=0;i<12;i++)await Promise.resolve();}
async function answer(i,payload,ok=true){requests[i].resolve({ok,json:async()=>payload});await flush();}
(async()=>{
 await answer(0,{data:{state:'pending',name:'<img src=x onerror=alert(1)>','member-number':'26S01010001'}});
 assert.match(requests[1].url,/component=member_profile/);
 const profile={values:{birthYear:0,sex:'',music:[]},options:{sex:['Muski','Zenski'],music:['House','Live']},complete:false,editable:true,yearMin:1900,yearMax:2026,message:''};
 await answer(1,{ok:true,profile,csrf:'fixture-csrf'});
 const form=w.document.querySelector('form'),year=form.elements.namedItem('birthYear'),sex=form.elements.namedItem('sex');
 assert.equal(w.document.querySelector('[data-club-panel="profile"]').hidden,false);
 w.document.querySelector('[data-club-tab="wallet"]').click();assert.equal(w.document.querySelector('[data-club-panel="profile"]').hidden,false,'missing profile is the first screen');
 assert.deepEqual([...form.querySelectorAll('input[name=music]')].map(n=>n.value),['House','Live'],'music comes from process metadata');
 assert.equal(form.querySelector('[name=quota],[name=inviter],[name=status],[name=case]'),null);
 year.value='1990';sex.value='Muski';form.querySelector('input[name=music]').checked=true;
 form.dispatchEvent(new w.Event('submit',{cancelable:true}));form.dispatchEvent(new w.Event('submit',{cancelable:true}));
 assert.equal(requests.length,3,'duplicate submit is blocked');
 assert.deepEqual(JSON.parse(requests[2].options.body),{birthYear:1990,sex:'Muski',music:['House']});assert.equal(requests[2].options.headers['X-CSRF-Token'],'fixture-csrf');
 await answer(2,{ok:false,error:'Ponovi snimanje'},false);assert.equal(year.value,'1990');assert.equal(form.querySelector('input[name=music]').checked,true);
 form.dispatchEvent(new w.Event('submit',{cancelable:true}));
 await answer(3,{ok:true,profile:{...profile,values:{birthYear:1990,sex:'Muski',music:['House']},complete:true},csrf:'fixture-csrf'});
 assert.equal(w.document.querySelector('[data-club-panel=home]').hidden,false,'saved complete profile reaches the membership view');
 w.document.querySelector('[data-club-tab=profile]').click();assert.equal(w.document.querySelector('[data-club-panel=profile]').hidden,false,'complete profile stays editable');
 assert.equal(w.document.querySelectorAll('img[src=x]').length,0,'names and catalog values are text');
 dom.window.close();console.log('Member profile: first screen, metadata choices, field whitelist, CSRF, duplicate submit, retained input and edit passed.');
})().catch(error=>{dom.window.close();console.error(error);process.exitCode=1;});
