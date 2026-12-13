import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileDarkCss,adaptSvg,componentTheme,adaptThemeLogos} from './component-theme.mjs';

test('nested responsive rules adapt literal surfaces and preserve native fallback paints',()=>{
 const css=compileDarkCss('@media(max-width:600px){.card:is(.a,.b),.other{background:#f7f8f4;color:var(--wf-color-text,#172033);border:1px solid #d7dfe9}}');
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/html\[data-wf-theme="dark"\] \.card:is\(\.a,\.b\),html\[data-wf-theme="dark"\] \.other/);
 assert.match(css,/background:var\(--wf-color-surface\)/);
 assert.match(css,/border:1px solid var\(--wf-color-border\)/);
 assert.doesNotMatch(css,/color:var\(--wf-color-text/);
});
test('strings, URLs, masks, geometry and manual-theme ownership are retained',()=>{
 const css=compileDarkCss('.x{background:url("/white.svg#fff") #fff;content:"#fff;{white}";mask-image:linear-gradient(black,transparent);width:10px}@media(prefers-color-scheme:dark){.x{background:#000}}');
 assert.match(css,/url\("\/white.svg#fff"\)/);
 assert.doesNotMatch(css,/content:|mask-image:|width:|prefers-color-scheme/);
});
test('native primary buttons use on-primary and translucent borders retain opacity',()=>{
 const css=compileDarkCss('.button{background:var(--wf-color-primary);color:#fff;border:1px solid #ffffff29}');
 assert.match(css,/color:var\(--wf-color-on-primary\)/);
 assert.match(css,/color-mix\(in srgb,var\(--wf-color-border\) 16.078%,transparent\)/);
 assert.match(compileDarkCss('.submit{background:var(--wf-color-primary,#176b57);color:#fff}'),/color:var\(--wf-color-on-primary\)/);
});
test('SVG paint receives theme tokens without altering paths or external brand images',()=>{
 const html='<img src="logo-white.svg"><svg viewBox="0 0 24 24"><path d="M1 2h3" fill="#fffdf6" stroke="#254d40"/><path fill="none" stroke="currentColor"/></svg>';
 const result=adaptSvg(html);assert.equal(result.paints,2);
 assert.match(result.content,/fill="var\(--es-art-paper,#fffdf6\)"/);
 assert.match(result.content,/stroke="var\(--es-art-line,#254d40\)"/);
 assert.match(result.content,/d="M1 2h3"/);assert.match(result.content,/src="logo-white.svg"/);
 assert.match(result.content,/fill="none" stroke="currentColor"/);
 assert.equal(adaptSvg(result.content).paints,0);
});
test('only SVG-bearing component definitions change; access and noncomponents remain intact',()=>{
 const definition={access:{visibility:'authenticated'},styles:[{name:'a.css',content:'.card{background:#fff}'}],htmlContent:'<svg><path fill="#fff" d="M1 2"/></svg>',settingsSchema:{a:'unchanged'}};
 const snapshot={items:[{itemType:'component',itemKey:'a',draftRevision:7,definition},{itemType:'page',itemKey:'p',definition:{title:'unchanged'}}]};
 const before=JSON.stringify(snapshot),r=componentTheme(snapshot);
 assert.equal(JSON.stringify(snapshot),before);assert.equal(r.changes.length,1);assert.equal(r.changes[0].expectedRevision,7);
 assert.deepEqual(r.changes[0].definition.access,definition.access);assert.deepEqual(r.changes[0].definition.settingsSchema,definition.settingsSchema);
 assert.equal(r.changes[0].definition.styles[0].content,definition.styles[0].content);
});

test('multiple responsive blocks preserve their own closing braces and later rules',()=>{
 const snapshot={items:[{itemType:'component',itemKey:'a',draftRevision:1,definition:{styles:[{name:'a.css',content:'@media(max-width:900px){.a{background:#fff}}@media(max-width:600px){.a{color:#111}}.tail{background:#fff}'}]}}]};
 const css=componentTheme(snapshot).css;
 assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
 assert.match(css,/\}\s*\}\s*@media\(max-width:600px\)/);
 assert.match(css,/\}\s*\}\s*html\[data-wf-theme="dark"\] \.tail/);
});

test('shared header colors are covered without recursively compiling generated assets',()=>{
 const d={styles:[{name:'elastyc-header.css',content:'.nav>.group>.link{color:#163a49}.featured{background:#e1f4e9}'},{name:'elastyc-component-theme.css',content:'.should-not-recompile{color:#fff}'}]};
 const r=componentTheme({items:[{itemType:'layout',itemKey:'main-layout',draftRevision:1,definition:d}]});
 assert.match(r.css,/html\[data-wf-theme="dark"\] \.nav>\.group>\.link/);
 assert.doesNotMatch(r.css,/should-not-recompile/);assert.equal(r.changes.length,0);
});

test('error and success feedback retain semantic status colors',()=>{
 const css=compileDarkCss('.status[data-state="error"]{color:#b42318;background:#fff2f2;border:1px solid #f3a6a0}.success{color:#176b57}');
 assert.match(css,/color:var\(--wf-color-danger\)/);
 assert.match(css,/background:color-mix\(in srgb,var\(--wf-color-danger\) 10%,var\(--wf-color-surface\)\)/);
 assert.match(css,/color:var\(--wf-color-success\)/);
});

test('approved green AI chart retains distinct series and selected tab paint',()=>{
 const css=compileDarkCss('.elastyc-home .ai-conversation{--ai-surface:#142d24}.ai-conversation-bar{background:#83d8b1}.ai-conversation-bar-previous{background:linear-gradient(to right,#609783 89.2857%,#2d5043 89.2857%)}.ai-conversation-tabs button[aria-selected="true"]{background:#2a503f;color:#a5efca}');
 assert.match(css,/--ai-surface:#142d24/);
 assert.match(css,/background:#83d8b1/);
 assert.match(css,/#609783 89.2857%,#2d5043 89.2857%/);
 assert.match(css,/background:#2a503f;color:#a5efca/);
});
test('integration logo has a single deferred theme source and preparation is idempotent',()=>{
 const brand={logoLightUrl:'/logo-light.svg',logoDarkUrl:'/logo-dark.svg'};
 const html='<div class="ew2-hub"><img src="data:image/svg+xml;base64,old" alt="Old"></div><img src="other.svg">';
 const result=adaptThemeLogos(html,brand);
 assert.match(result,/data-es-logo-dark="\/logo-dark.svg"/);
 assert.doesNotMatch(result,/src="data:|src="\/logo-/);
 assert.match(result,/<img src="other.svg">/);
 assert.equal(adaptThemeLogos(result,brand),result);
});
