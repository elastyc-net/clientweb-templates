/* Legacy custom components consume the native palette without changing Light,
 * content, providers, image pixels, geometry, or the ThemeRuntime preference. */
const prefix='html[data-wf-theme="dark"]';
const token=name=>`var(--wf-color-${name})`;
const kinds={text:token('text'),muted:token('muted'),primary:token('primary'),surface:token('surface'),background:token('background'),raised:token('secondary'),border:token('border'),inverse:token('on-primary'),danger:token('danger'),success:token('success'),'danger-surface':`color-mix(in srgb,${token('danger')} 10%,${token('surface')})`,'success-surface':`color-mix(in srgb,${token('success')} 10%,${token('surface')})`};

function scanEnd(s,start,delimiter){
 let depth=0,quote='',comment=false;
 for(let i=start;i<s.length;i++){
  const c=s[i],n=s[i+1];
  if(comment){if(c==='*'&&n==='/'){comment=false;i++;}continue;}
  if(quote){if(c==='\\'){i++;continue;}if(c===quote)quote='';continue;}
  if(c==='/'&&n==='*'){comment=true;i++;continue;}
  if(c==='"'||c==="'"){quote=c;continue;}
  if(c==='('||c==='[')depth++;
  if(c===')'||c===']')depth--;
  if(depth===0&&delimiter.includes(c))return i;
 }
 return s.length;
}
function endBlock(s,start){
 let depth=1,quote='',comment=false;
 for(let i=start;i<s.length;i++){
  const c=s[i],n=s[i+1];
  if(comment){if(c==='*'&&n==='/'){comment=false;i++;}continue;}
  if(quote){if(c==='\\'){i++;continue;}if(c===quote)quote='';continue;}
  if(c==='/'&&n==='*'){comment=true;i++;continue;}
  if(c==='"'||c==="'"){quote=c;continue;}
  if(c==='{')depth++;
  if(c==='}'&&--depth===0)return i;
 }
 throw Error('Unbalanced component stylesheet');
}
function parts(s,delimiter){
 const result=[];let at=0;
 while(at<s.length){const end=scanEnd(s,at,delimiter);result.push(s.slice(at,end).trim());at=end+1;}
 return result.filter(Boolean);
}
export function declarations(body){
 return parts(body,';').map(s=>{const at=scanEnd(s,0,':');return {name:s.slice(0,at).trim(),value:s.slice(at+1).trim()};}).filter(x=>x.name&&x.value);
}
function rgb(color){
 if(color.toLowerCase()==='white')return [255,255,255,1];
 if(color.toLowerCase()==='black')return [0,0,0,1];
 if(color[0]==='#'){
  let h=color.slice(1);if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('');
  return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),h.length===8?parseInt(h.slice(6),16)/255:1];
 }
 const m=color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
 return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null;
}
function luminance([r,g,b]){return .2126*r/255+.7152*g/255+.0722*b/255;}
function variableRole(name){
 if(/(?:^--ink$|[-]ink$|[-]text$)/.test(name))return 'text';
 if(/muted|light-muted/.test(name))return 'muted';
 if(/line|border/.test(name))return 'border';
 if(/(?:mint|teal|accent|primary)/.test(name)&&!/(on-|text)/.test(name))return 'primary';
 if(/(?:paper|cream|navy$|hero-surface)/.test(name))return 'background';
 if(/(?:white|surface|wash|soft|panel)/.test(name))return 'surface';
 return null;
}
function roleFor(name,value,selector,primaryBackground){
 if(name.startsWith('--'))return variableRole(name);
 const status=/error|invalid|danger|destructive/i.test(selector)?'danger':/success/i.test(selector)?'success':null;
 if(status){
  if(['color','fill','stroke'].includes(name)||/^(border|outline)/.test(name))return status;
  if(/^background/.test(name))return status+'-surface';
 }
 if(name==='color')return primaryBackground?'inverse':'text';
 if(name==='fill')return 'art-fill';
 if(name==='stroke')return 'art-line';
 if(name==='stop-color')return 'art-fill';
 if(/^(border|outline|column-rule|text-decoration)/.test(name))return /focus|aria-selected|\.active/.test(selector)?'primary':'border';
 if(name==='box-shadow'||name==='text-shadow')return 'shadow';
 if(/^background/.test(name)){
  if(primaryBackground)return 'primary';
  return /hero|\.section\b|\.contact\b|dark-opening|header-shell|cta-section/.test(selector)?'background':'surface';
 }
 return null;
}
function recolor(color,role){
 const c=rgb(color);if(!c)return color;
 const lum=luminance(c),sat=(Math.max(...c.slice(0,3))-Math.min(...c.slice(0,3)))/255;
 let result;
 if(role==='art-fill')result=lum>.72?kinds.surface:lum>.43?kinds.raised:kinds.primary;
 else if(role==='art-line')result=lum>.72?kinds.border:kinds.primary;
 else if(role==='shadow')result=kinds.background;
 else if(role==='text')result=sat>.16&&lum>.2&&lum<.78?kinds.primary:lum>.26&&lum<.77?kinds.muted:kinds.text;
 else result=kinds[role];
 if(!result)return color;
 if(c[3]<1)return `color-mix(in srgb,${result} ${+(c[3]*100).toFixed(3)}%,transparent)`;
 return result;
}
/* Preserve var() fallbacks, urls, strings and comments. Only literal paint is
 * adapted; image URLs and CSS masks have independent alpha semantics. */
function colors(value,role){
 let out='',at=0;
 const color=/^(#[a-fA-F0-9]{8}\b|#[a-fA-F0-9]{6}\b|#[a-fA-F0-9]{4}\b|#[a-fA-F0-9]{3}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b)/i;
 while(at<value.length){
  const rest=value.slice(at),q=value[at];
  if(q==='"'||q==="'"){
   let end=at+1;while(end<value.length){if(value[end]==='\\'){end+=2;continue;}if(value[end++]===q)break;}
   out+=value.slice(at,end);at=end;continue;
  }
  const f=rest.match(/^(?:var|url)\(/i);
  if(f){let depth=1,end=at+f[0].length;while(end<value.length&&depth){if(value[end]==='(')depth++;if(value[end]===')')depth--;end++;}out+=value.slice(at,end);at=end;continue;}
  const m=rest.match(color);
  if(m){out+=recolor(m[0],role);at+=m[0].length;}else{out+=q;at++;}
 }
 return out;
}
function adaptDeclaration(d,selector,all){
 // The approved AI demo is an intentionally green illustration, including its
 // chart series and all three tabs. Keep its coordinated paint together.
 if(/\.ai-conversation(?:[-\s.:#[>]|$)/.test(selector)
   && /^(?:--ai-|color$|fill$|stroke$|background|border|outline|box-shadow|text-shadow)/.test(d.name))return d;
 if(d.name==='color-scheme'&&d.value==='light')return {...d,value:'dark'};
 const background=all.find(x=>x.name==='background'||x.name==='background-color')?.value||'';
 // Native primary and mint buttons need their native contrasting text.
 const primaryBackground=/var\(--(?:wf-color-(?:primary|accent)|area-primary|teal(?:-dark)?|mint)\s*[,)]/.test(background)
   || (/button|action|\bcta\b/.test(selector)&&/^\s*#[0-9a-f]{3,8}\s*$/i.test(background)&&(()=>{const c=rgb(background);return c&&c[1]>c[0]*1.15&&c[1]>c[2]*1.03&&luminance(c)>.3;})());
 const role=roleFor(d.name,d.value,selector,primaryBackground);if(!role)return null;
 let value=colors(d.value,role);
 // A legacy token named white is used for both paper and ink. Its ink use must
 // stay readable when its paper use follows the surface palette.
 if(d.name==='color'&&/^var\(--(?:white|area-white|wf-color-surface)(?:,[^)]*)?\)$/.test(value))value=primaryBackground?kinds.inverse:kinds.text;
 if(d.name==='color'&&primaryBackground)value=kinds.inverse;
 return value===d.value?null:{...d,value};
}
function scope(selector){
 return parts(selector,',').map(s=>/^(:root|html)(?=[\s.:#[>]|$)/.test(s)?s.replace(/^(:root|html)/,prefix):`${prefix} ${s}`).join(',');
}
export function compileDarkCss(css){
 let at=0,out='';css=css.replace(/\/\*[\s\S]*?\*\//g,'');
 while(at<css.length){
  const open=scanEnd(css,at,'{;');if(open===css.length)break;
  const head=css.slice(at,open).trim();if(css[open]===';'){at=open+1;continue;}
  const close=endBlock(css,open+1),body=css.slice(open+1,close);at=close+1;
  if(head.startsWith('@')){
   if(/^@(media|supports|layer|container)\b/.test(head)&&!head.includes('prefers-color-scheme')){const nested=compileDarkCss(body);if(nested)out+=`${head}{${nested}}\n`;}
   continue;
  }
  if(!head)continue;
  const all=declarations(body),changed=all.map(d=>adaptDeclaration(d,head,all)).filter(Boolean);
  if(changed.length)out+=`${scope(head)}{${changed.map(d=>`${d.name}:${d.value}`).join(';')}}\n`;
 }
 return out;
}
export function adaptSvg(html){
 let paints=0;
 const content=html.replace(/<svg\b[\s\S]*?<\/svg>/gi,svg=>svg.replace(/\b(fill|stroke|stop-color)=(['"])(#[0-9a-fA-F]{3,8})\2/g,(match,name,q,color)=>{
  if(!rgb(color))return match;
  const c=rgb(color),role=name==='stroke'?'line':luminance(c)>.72?'paper':luminance(c)>.43?'soft':'strong';paints++;
  return `${name}=${q}var(--es-art-${role},${color})${q}`;
 }));
 return {content,paints};
}
export function adaptThemeLogos(html,brand){
 if(!brand)return html;
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;');
 return html.replace(/(<[^>]+class="ew2-hub"[^>]*>\s*)<img\b[^>]*>/g,(match,container)=>
  `${container}<img data-es-theme-logo data-es-logo-light="${escape(brand.logoLightUrl)}" data-es-logo-dark="${escape(brand.logoDarkUrl)}" alt="Elastyc" width="285" height="77" loading="lazy" decoding="async">`);
}
export function componentTheme(snapshot,brand){
 const items=snapshot.items;if(!Array.isArray(items))throw Error('Expected fresh CMS items');
 let css='';const changes=[],coverage=[];
 for(const item of items){
  if(!['component','layout'].includes(item.itemType))continue;
  const definition=structuredClone(item.definition);let paints=0,styleRules=0;
  for(const style of definition.styles||[]){
   if(item.itemType==='layout'&&!['elastyc-header.css','elastyc-typography.css'].includes(style.name))continue;
   const adapted=compileDarkCss(style.content||'');
   if(adapted){css+=`/* ${item.itemKey} / ${style.name} */\n${adapted}`;styleRules+=adapted.split('\n').filter(Boolean).length;}
  }
  // Inline SVG paint is adapted; only the reviewed integration hub logo gets
  // native theme URLs. Prose, geometry and form/provider bindings remain.
  if(item.itemType==='component'&&typeof definition.htmlContent==='string'){
   const adapted=adaptSvg(definition.htmlContent);definition.htmlContent=adaptThemeLogos(adapted.content,brand);paints=adapted.paints;
  }
  if(paints||definition.htmlContent!==item.definition.htmlContent)changes.push({itemType:'component',itemKey:item.itemKey,expectedRevision:item.draftRevision,definition});
  coverage.push({itemType:item.itemType,component:item.itemKey,styleRules,svgPaints:paints});
 }
 return {css,changes,coverage};
}
