/** Authoring-only transformation. Apply to the exact authorized CMS source. */
export function canonicalHomeLinks(html) {
  if (typeof html !== 'string') throw new TypeError('Exact component HTML is required');
  return html.replace(/(\bhref\s*=\s*)(["'])\/pocetna(?=[?#"'])/gi, '$1$2/');
}
