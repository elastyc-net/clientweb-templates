// Immutable account/password-options release; all other commerce payloads retain their bytes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const hash = p => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex');
const write = (p, value) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), JSON.stringify(value, null, 2) + '\n'); };
const base = 'packages/webfront-commerce/1.4.4', target = 'packages/webfront-commerce/1.4.5';
if (spawnSync('git', ['ls-files', '--error-unmatch', target + '/manifest.json'], { cwd: root, stdio: 'ignore' }).status === 0) throw Error('Release already immutable');
const catalog = read('packages/catalog.json');
const entry = catalog.packages.find(p => p.packageKey === 'webfront-commerce' && p.version === '1.4.4');
if (!entry || entry.sha256 !== hash(base + '/manifest.json')) throw Error('Source manifest differs');
const previous = read(base + '/manifest.json');
const items = previous.items.map(item => {
  if (hash(base + '/' + item.path) !== item.sha256) throw Error('Source payload differs: ' + item.path);
  const dest = path.join(root, target, item.path); fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (item.itemKey !== 'commerce-account') fs.copyFileSync(path.join(root, base, item.path), dest);
  else {
    const definition = read(base + '/' + item.path);
    if (item.itemType === 'component') {
      definition.scripts.find(s => s.name === 'commerce-account.js').content = fs.readFileSync(path.join(root, '../common/Elastyc/FrontAuth/commerce-account.js'), 'utf8');
      definition.htmlContent = definition.htmlContent.replace('data-wf-shared-commerce-account ', 'data-wf-shared-commerce-account data-password-strength="{{setting:password-strength}}" ');
      definition.settingsSchema.properties['password-strength'] = { type: 'string', enum: ['meter', 'off'], maxLength: 8, title: 'Pokazivač jačine lozinke' };
      definition.settingsDefaults['password-strength'] = 'meter';
    } else if (item.itemType === 'page-template') definition.regions.main[0].settings['password-strength'] = 'meter';
    write(target + '/' + item.path, definition);
  }
  return { ...item, sha256: hash(target + '/' + item.path) };
});
write(target + '/manifest.json', { ...previous, version: '1.4.5', items });
catalog.packages = catalog.packages.filter(p => !(p.packageKey === 'webfront-commerce' && p.version === '1.4.5'));
catalog.packages.push({ packageKey: 'webfront-commerce', version: '1.4.5', manifest: 'webfront-commerce/1.4.5/manifest.json', sha256: hash(target + '/manifest.json') });
write('packages/catalog.json', catalog);
const pins = read('packages/bootstrap.json'); pins.packages.find(p => p.packageKey === 'webfront-commerce').version = '1.4.5'; write('packages/bootstrap.json', pins);
console.log('Prepared commerce 1.4.5; previous releases and unrelated component bytes preserved.');
