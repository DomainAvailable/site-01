// Helpers for page text imported from the vault (src/content/*.json).
import products from '../data/products.json';

const pages = import.meta.glob('../content/**/*.json', { eager: true, import: 'default' });

export function getPage(path) {
  const page = pages[`../content/${path}.json`];
  if (!page) throw new Error(`Missing content file: src/content/${path}.json. Run "npm run import".`);
  return page;
}

export function productById(id) {
  const p = products.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown product id: ${id}`);
  return p;
}

export { products };

/** Replaces {{product-id}} tokens with the product's current name. Plain text out. */
export function names(text = '') {
  return String(text).replace(/\{\{([\w-]+)\}\}/g, (_, id) => productById(id).name);
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escapes text, applies product names, **bold** and [links](/path/) to pages on this site. Safe HTML string for set:html. */
export function inline(text = '') {
  return escapeHtml(names(text))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[\w\-/#]*)\)/g, '<a href="$2">$1</a>');
}

/** Removes [link](/path/) markup, for plain-text uses. */
export const plain = (text = '') => names(text).replace(/\[([^\]]+)\]\((\/[\w\-/#]*)\)/g, '$1');

/** Splits a paragraph field into paragraphs of safe HTML. */
export function paras(text = '') {
  return String(text)
    .split(/\n\n+/)
    .filter(Boolean)
    .map(inline);
}

/** Splits "Label: text" list items. */
export function labelled(items = []) {
  return items.map((item) => {
    const i = item.indexOf(':');
    return i === -1 ? { label: item, text: '' } : { label: item.slice(0, i).trim(), text: item.slice(i + 1).trim() };
  });
}

export const stageNames = { collect: 'Collect', correct: 'Correct', protect: 'Protect' };
export const formNames = {
  project: 'Project',
  emergency: 'Emergency service',
  managed: 'Managed service',
  consulting: 'Consulting',
};

export const serviceUrl = (p) => `/services/${p.slug}/`;
