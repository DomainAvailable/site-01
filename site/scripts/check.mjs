// Post-build checks on dist/. Fails the build on anything that would break the
// Content Security Policy, a broken internal link, or basic page hygiene.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, posix } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGE_LIMIT_KB = 400; // HTML + CSS + JS per page, before compression. Images excluded.

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const files = await walk(DIST);
const rel = (f) => '/' + relative(DIST, f).split('\\').join('/');
const known = new Set(files.map(rel));
const errors = [];

function resolves(url, from) {
  const clean = url.split('#')[0].split('?')[0];
  if (!clean) return true;
  const abs = clean.startsWith('/') ? clean : posix.join(posix.dirname(from), clean);
  return known.has(abs) || known.has(abs.replace(/\/?$/, '/index.html')) || known.has(abs + '.html');
}

for (const f of files.filter((f) => f.endsWith('.html'))) {
  const page = rel(f);
  const html = await readFile(f, 'utf8');
  const err = (m) => errors.push(`${page}: ${m}`);

  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html.replace(/<script[^>]*type="application\/ld\+json"[^>]*>/gi, ''))) err('inline <script> (blocked by CSP)');
  if (/<style[\s>]/i.test(html)) err('inline <style> (blocked by CSP)');
  if (/\sstyle\s*=\s*["']/i.test(html)) err('style="" attribute (blocked by CSP)');
  if (/\son[a-z]+\s*=\s*["']/i.test(html)) err('inline event handler (blocked by CSP)');
  if (!/<html[^>]*\blang="[a-z-]+"/i.test(html)) err('missing <html lang>');
  if (!/<title>[^<]{5,}<\/title>/i.test(html)) err('missing or short <title>');
  if (!/<meta name="description" content="[^"]{20,}"/i.test(html)) err('missing or short meta description');
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1 !== 1) err(`expected one <h1>, found ${h1}`);
  for (const img of html.match(/<img\b[^>]*>/gi) || []) if (!/\salt(=|\s|>)/i.test(img)) err(`<img> without alt: ${img.slice(0, 80)}`);
  if (/\{\{[a-z0-9-]+\}\}/i.test(html)) err('unreplaced {{token}}');

  let weight = Buffer.byteLength(html);
  for (const m of html.matchAll(/\b(?:href|src|srcset|poster)="([^"]+)"/gi)) {
    for (const part of m[1].split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (!url || /^(https?:|mailto:|tel:|data:|#)/i.test(url)) continue;
      if (!resolves(url, page)) err(`broken link: ${url}`);
      else if (/\.(css|js)$/.test(url)) {
        const p = join(DIST, url);
        weight += (await stat(p).catch(() => ({ size: 0 }))).size;
      }
    }
  }
  if (weight / 1024 > PAGE_LIMIT_KB) err(`page weight ${(weight / 1024).toFixed(0)} KB over ${PAGE_LIMIT_KB} KB`);
}

if (errors.length) {
  console.error(`check: ${errors.length} problem(s)\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`check: ${files.filter((f) => f.endsWith('.html')).length} pages passed`);
