export function addGuestEntry(definition, script, css) {
 const d=structuredClone(definition);
 if(d.componentKey!=='chrome-navigation'||d.htmlContent.includes('data-wfmenu-guest-auth-top'))throw Error('Unexpected navigation baseline');
 const toolbar='<div class="wfmenu-nav__toolbar">';
 if(d.htmlContent.split(toolbar).length!==2)throw Error('Expected one toolbar');
 const register='<a data-es-guest-only href="{{setting:registration-url}}" data-wfmenu-register-drawer hidden>{{setting:registration-label}}</a>';
 const entry='<span class="wfmenu-nav__guest-auth" data-wfmenu-guest-auth-top hidden><a data-es-guest-only href="{{setting:account-url}}">Prijava</a><span aria-hidden="true">/</span><a data-es-guest-only href="{{setting:registration-url}}">{{setting:registration-label}}</a></span>';
 d.htmlContent=d.htmlContent.replace('<nav ','<nav data-wfmenu-guest-auth="{{setting:guest-auth-links}}" ').replace(toolbar,toolbar+entry);
 const account=/<a\b[^>]*data-wfmenu-account-link[^>]*>[\s\S]*?<\/a>/g;
 if([...d.htmlContent.matchAll(account)].length!==1)throw Error('Expected one account entry');
 d.htmlContent=d.htmlContent.replace(account,match=>match+register);
 d.scripts.push({name:'guest-entry.js',content:script});d.styles.push({name:'guest-entry.css',content:css});
 Object.assign(d.settingsSchema.properties,{
  'guest-auth-links':{type:'boolean',default:false,title:'Prijava i registracija u zaglavlju'},
  'registration-url':{type:'string',maxLength:240,format:'safe-url',default:'/nalog?elastyc_registration=1',title:'Adresa registracije'},
  'registration-label':{type:'string',maxLength:80,default:'Registracija',title:'Naziv registracije'}
 });
 d.settingsDefaults=d.settingsDefaults||{};
 Object.assign(d.settingsDefaults,{'guest-auth-links':false,'registration-url':'/nalog?elastyc_registration=1','registration-label':'Registracija'});
 return d;
}
