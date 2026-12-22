// Imports page text from the vault into the site.
//
//   npm run import                       (reads the default vault folder)
//   npm run import -- "D:\path\website"  (reads another folder)
//
// Source format (one .md file per page, see "How to edit.md" in the vault folder):
//   ---                      frontmatter: key: value lines
//   ## section               starts a section
//   ### field                starts a field inside the section
//   text                     paragraphs, blank line between them
//   - item                   list items (a field with only items becomes a list)
//   <!-- ... -->             notes and graphic placeholders, ignored
//
// Output: src/content/<path>.json, committed to the repo, so builds never need the vault.

import { readFileSync, writeFileSync, readdirSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, '..');
const defaultSource = join(process.env.OneDrive ?? '', 'Documents', 'Obsidian', 'Stabyl', '50-Content', 'website');
const source = process.argv[2] ?? process.env.STABYL_CONTENT ?? defaultSource;
const target = join(site, 'src', 'content');

if (!existsSync(source)) {
  console.error(`Content folder not found: ${source}`);
  process.exit(1);
}

const products = JSON.parse(readFileSync(join(site, 'src', 'data', 'products.json'), 'utf8'));
const productIds = new Set(products.map((p) => p.id));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

export function parse(text, file) {
  const problems = [];
  const lines = text.replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const page = { meta: {}, sections: {} };
  let i = 0;

  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') {
      const m = lines[i].match(/^([\w-]+):\s*(.*)$/);
      if (m) page.meta[m[1]] = m[2].trim();
      else if (lines[i].trim()) problems.push(`frontmatter line not understood: "${lines[i]}"`);
      i++;
    }
    i++;
  }

  let section = null;
  let field = null;
  let buffer = [];

  const flush = () => {
    if (!section || !field) return;
    const items = [];
    const paras = [];
    let para = [];
    for (const raw of buffer) {
      const line = raw.trim();
      if (line.startsWith('- ')) {
        if (para.length) { paras.push(para.join(' ')); para = []; }
        items.push(line.slice(2).trim());
      } else if (line === '') {
        if (para.length) { paras.push(para.join(' ')); para = []; }
      } else {
        para.push(line);
      }
    }
    if (para.length) paras.push(para.join(' '));
    if (items.length && paras.length) problems.push(`[${section}] ${field}: mixes paragraphs and list items; kept the list items`);
    page.sections[section][field] = items.length ? items : paras.join('\n\n');
    buffer = [];
  };

  for (; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if ((m = line.match(/^##\s+(.+?)\s*$/)) && !line.startsWith('###')) {
      flush();
      section = m[1].trim();
      field = null;
      page.sections[section] ??= {};
    } else if ((m = line.match(/^###\s+(.+?)\s*$/))) {
      flush();
      if (!section) problems.push(`field "${m[1]}" appears before any section`);
      field = m[1].trim();
    } else if (field) {
      buffer.push(line);
    } else if (line.trim() && section) {
      problems.push(`[${section}] text outside a field: "${line.trim().slice(0, 60)}"`);
    }
  }
  flush();

  const all = JSON.stringify(page);
  for (const [, id] of all.matchAll(/\{\{([\w-]+)\}\}/g)) {
    if (!productIds.has(id)) problems.push(`unknown product name token {{${id}}}`);
  }
  for (const p of problems) console.warn(`  ${relative(source, file)}: ${p}`);
  return page;
}

let count = 0;
for (const file of walk(source)) {
  if (extname(file) !== '.md' || file.endsWith('How to edit.md')) continue;
  const rel = relative(source, file).replace(/\\/g, '/').replace(/\.md$/, '');
  const page = parse(readFileSync(file, 'utf8'), file);
  const out = join(target, `${rel}.json`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(page, null, 2) + '\n');
  count++;
  console.log(`  ${rel}`);
}
console.log(`Imported ${count} pages from ${source}`);
