const fs=require('node:fs');const path=require('node:path');const root=__dirname;
const component=JSON.parse(fs.readFileSync(path.join(root,'component.base.json'),'utf8'));
component.htmlContent=fs.readFileSync(path.join(root,'member.html'),'utf8');
component.styles=[{name:'socialclub-member.css',content:fs.readFileSync(path.join(root,'member.css'),'utf8')}];
component.scripts.push({name:'socialclub-member.js',content:fs.readFileSync(path.join(root,'member.js'),'utf8')});
if(require.main===module)process.stdout.write(JSON.stringify(component));module.exports=component;
