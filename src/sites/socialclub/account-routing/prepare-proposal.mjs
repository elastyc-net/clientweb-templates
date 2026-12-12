// Authoring only: read complete connector exports; never write to CMS or IIS.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = path.dirname(fileURLToPath(import.meta.url));
const [inputDir, outputDir] = process.argv.slice(2);
if (!inputDir || !outputDir || path.resolve(inputDir) === path.resolve(outputDir)) {
  throw new Error('Use: node prepare-proposal.mjs SAVED_DEFINITIONS NEW_OUTPUT_DIRECTORY');
}
const source = name => fs.readFileSync(path.join(base, name), 'utf8');
const keys = ['socialclub-shared-header', 'socialclub-shared-footer', 'socialclub-login',
  'socialclub-membership', 'socialclub-member-layout'];
fs.mkdirSync(outputDir, { recursive: true });
for (const key of keys) {
  const definition = JSON.parse(fs.readFileSync(path.join(inputDir, key + '.json'), 'utf8'));
  if ((definition.componentKey || definition.layoutKey) !== key) throw new Error('Unexpected identity: ' + key);
  const asset = (field, name) => {
    const matches = definition[field].filter(item => item.name === name);
    if (matches.length !== 1) throw new Error('Review changed asset contract: ' + name);
    return matches[0];
  };
  if (key === 'socialclub-shared-header') {
    definition.htmlContent = source('header.html').trim();
    asset('scripts', 'socialclub-shared-header.js').content = source('header.js');
    asset('scripts', 'ak-social-language.js').content = source('language.js');
    asset('styles', 'socialclub-shared-header.css').content += '\n' + source('header.css');
  } else if (key === 'socialclub-shared-footer') {
    definition.htmlContent = source('footer.html').trim();
  } else if (key === 'socialclub-login' || key === 'socialclub-membership') {
    definition.htmlContent = definition.htmlContent.replace(/href="\/pocetna(?=["?#])/g, 'href="/');
    asset('scripts', 'socialclub-auth.js').content = source('auth.js');
  } else {
    if (!definition.htmlContent.includes('{{region:main}}') || definition.regions.header) {
      throw new Error('Review changed member layout before preparing shared chrome.');
    }
    definition.regions.header = { required: false, defaults: [{ globalSectionKey: 'socialclub-shared-header-section' }] };
    definition.htmlContent = definition.htmlContent
      .replace('<body data-release=', '<body data-club-shared-chrome data-release=')
      .replace('{{region:main}}', '{{region:header}}{{region:main}}');
  }
  fs.writeFileSync(path.join(outputDir, key + '.json'), JSON.stringify(definition, null, 2) + '\n', { flag: 'wx' });
}
console.log('Prepared five definitions. Bind fresh revisions/snapshot, plan_shared_layout, then preview every affected page. Root route is a separate typed proposal.');
