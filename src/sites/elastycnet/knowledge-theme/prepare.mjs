import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const [input, output] = process.argv.slice(2);
if (!input || !output || path.resolve(input) === path.resolve(output)) throw new Error('Use prepare.mjs <current-layout.json> <new-layout.json>; retain the preimage.');
const layout = JSON.parse(await readFile(input, 'utf8'));
if (layout.layoutKey !== 'main-layout') throw new Error('Expected the current Elastyc main-layout.');
const pairs = JSON.parse(await readFile(path.join(dir, 'image-pairs.json'), 'utf8'));
const urls = new Set();
for (const pair of pairs) {
  if (!pair.id || !['light', 'dark'].every(theme => /^https:\/\/elastyc\.net\/webfront-assets\/media\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(pair[theme]))) throw new Error('Image pair requires an ID and two verified Media Library URLs.');
  if (pair.light === pair.dark || [pair.light, pair.dark].some(url => urls.has(url))) throw new Error('A real screenshot can belong to only one theme pair.');
  urls.add(pair.light); urls.add(pair.dark);
}
const groups = JSON.parse(await readFile(path.join(dir, 'media-groups.json'), 'utf8'));
const groupIds = new Set();
for (const group of groups) {
  if (!group.id || groupIds.has(group.id) || !group.web) throw new Error('Media scenarios require a unique ID and verified Web view.');
  if (!group.mobile && (!group.web.light || !group.web.dark || group.web.light.original === group.web.dark.original)) throw new Error('Single-view scenarios require a distinct Light/Dark pair.');
  groupIds.add(group.id);
  for (const device of group.mobile ? ['web', 'mobile'] : ['web']) {
    if (!Object.keys(group[device]).length) throw new Error('Media view has no real screenshot.');
    for (const [theme, asset] of Object.entries(group[device])) {
      if (!['light','dark'].includes(theme) || !['original','preview'].every(field => /^https:\/\/elastyc\.net\/webfront-assets\/media\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(asset[field])) || !Number.isInteger(asset.width) || !Number.isInteger(asset.height) || asset.width < 1 || asset.height < 1) throw new Error('Invalid verified media variant.');
    }
  }
}
const css = (await readFile(path.join(dir, 'knowledge-theme.css'), 'utf8')) + '\n' + (await readFile(path.join(dir, 'knowledge-media.css'), 'utf8'));
const js = (await readFile(path.join(dir, 'knowledge-theme.js'), 'utf8')).replace('__ELASTYC_KB_IMAGE_PAIRS__', JSON.stringify(pairs)) + '\n' + (await readFile(path.join(dir, 'knowledge-media.js'), 'utf8')).replace('__ELASTYC_KB_MEDIA_GROUPS__', JSON.stringify(groups));
for (const [field, name, content] of [['styles', 'elastyc-kb-appearance.css', css], ['scripts', 'elastyc-kb-appearance.js', js]]) {
  const asset = { name, content };
  const index = layout[field].findIndex(entry => entry.name === name);
  if (index === -1) layout[field].push(asset); else layout[field][index] = asset;
}
await writeFile(output, JSON.stringify(layout, null, 2) + '\n');
console.log(JSON.stringify({layoutKey:layout.layoutKey, pairs:pairs.length, mediaGroups:groups.length, output}));
