// Prepare native Save Draft input without writing to a tenant or publishing.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {isDeepStrictEqual} from 'node:util';import {fileURLToPath} from 'node:url';import {addGuestEntry} from '../../../chrome/guest-entry-definition.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../../..');
const [baseline,output]=process.argv.slice(2);if(!output)throw Error('Usage: prepare.mjs baseline.json output-directory');
const snapshot=JSON.parse(fs.readFileSync(baseline,'utf8'));if(snapshot.siteKey!=='site-megapodnew2')throw Error('Wrong tenant');
const item=key=>{const matches=snapshot.items.filter(i=>i.itemKey===key);if(matches.length!==1)throw Error('Missing scoped item '+key);return matches[0];};
const navigation=item('chrome-navigation'),header=item('design-main-layout-header');
const nav=addGuestEntry(navigation.definition,fs.readFileSync(path.join(root,'src/chrome/guest-entry.js'),'utf8'),fs.readFileSync(path.join(root,'src/chrome/guest-entry.css'),'utf8'));
const head=structuredClone(header.definition);let found=0;
function visit(value){if(!value||typeof value!=='object')return;if(value.componentKey==='chrome-navigation'){Object.assign(value.settings,{'guest-auth-links':true,'registration-url':'/nalog?elastyc_registration=1','registration-label':'Registracija'});found++;}for(const child of Object.values(value))if(child&&typeof child==='object')visit(child);}
visit(head);if(found!==1)throw Error('Expected exactly one shared navigation instance');
const changes=[[navigation,nav],[header,head]];
for(const [key,from,to]of [['webfront-commerce','1.4.8','1.4.9'],['product-catalog','2.8.6','2.8.7']]){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'packages',key,from,'manifest.json'),'utf8'));
 for(const entry of manifest.items){if(entry.itemType!=='component')continue;const before=snapshot.items.find(i=>i.itemType==='component'&&i.itemKey===entry.itemKey);if(!before)throw Error('Missing installed standard component '+entry.itemKey);const previous=JSON.parse(fs.readFileSync(path.join(root,'packages',key,from,entry.path),'utf8'));if(!isDeepStrictEqual(before.definition,previous))throw Error('Local component override must be reviewed: '+entry.itemKey);const next=JSON.parse(fs.readFileSync(path.join(root,'packages',key,to,entry.path),'utf8'));changes.push([before,next]);}
}
const contact=item('case-form'),contactDefinition=structuredClone(contact.definition);const loader=contactDefinition.scripts.filter(s=>s.name==='case-form.js');if(loader.length!==1||!loader[0].content.includes('case-form.js?v=20261014-profile'))throw Error('Unexpected custom contact loader');loader[0].content=loader[0].content.replace('case-form.js?v=20261014-profile','case-form.js?v=20261214-form-readiness');changes.push([contact,contactDefinition]);
fs.mkdirSync(path.join(output,'before'),{recursive:true});const plan={siteKey:snapshot.siteKey,baseSnapshotHash:snapshot.snapshotHash,items:[]};
for(const [before,definition]of changes){const file=before.itemKey+'.json';fs.writeFileSync(path.join(output,'before',file),JSON.stringify(before.definition,null,2)+'\n');fs.writeFileSync(path.join(output,file),JSON.stringify(definition,null,2)+'\n');plan.items.push({itemType:before.itemType,itemKey:before.itemKey,expectedRevision:before.draftRevision,file,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(output,file))).digest('hex')});}
fs.writeFileSync(path.join(output,'plan.json'),JSON.stringify(plan,null,2)+'\n');console.log('Prepared revision-bound native Draft definitions with backups; custom styles, profile behavior and composition retained. No Library receipts changed.');
