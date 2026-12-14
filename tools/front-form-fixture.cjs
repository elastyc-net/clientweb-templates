// Presentation assets are prepared in commerce behavior fixtures; deferred readiness has its own suite.
const fs = require('node:fs'), path = require('node:path');
const common = process.env.PUBLIC_FORM_COMMON || path.resolve(__dirname, '../../common');
const source = fs.readFileSync(path.join(common, 'Elastyc/CaseForm/form-state.js'), 'utf8');
function prepare(window) {
 const link = window.document.createElement('link'); link.id = 'elastyc-intl-tel-css'; link.rel = 'stylesheet';
 link.href = '/common/intl-tel-input/dist/css/intlTelInput.min.css?v=29.1.2';
 Object.defineProperty(link, 'sheet', {value:{}}); window.document.head.appendChild(link);
}
module.exports = {runtime: script => source+'\n'+script, prepare};
