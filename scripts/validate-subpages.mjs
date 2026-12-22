import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parse } from 'yaml';

const config = parse(fs.readFileSync('.pages.yml', 'utf8'));
const supported = new Set(['string', 'text', 'rich-text', 'code', 'number', 'boolean', 'date', 'select', 'reference', 'image', 'file', 'object', 'block', 'uuid']);
const sections = ['research', 'publication', 'member', 'gallery', 'links', 'access'];
function fields(schema, data) {
  const names = new Set();
  for (const field of schema) {
    assert(!names.has(field.name), `Duplicate field: ${field.name}`);
    names.add(field.name);
    assert(supported.has(field.type), `Unsupported type: ${field.type}`);
    assert(typeof field.label === 'string' && /[^\x00-\x7F]/.test(field.label), `Missing Japanese label: ${field.name}`);
    const value = data?.[field.name];
    if (field.required) assert(value !== undefined && value !== null && value !== '', `Missing required field: ${field.name}`);
    if (value == null || value === '') continue;
    const array = field.list === true || field.type === 'image' && field.options?.multiple;
    if (array) assert(Array.isArray(value), `Expected array: ${field.name}`);
    for (const item of array ? value : [value]) {
      if (field.type === 'object') {
        assert(item && typeof item === 'object');
        fields(field.fields, item);
      } else if (field.type === 'number') {
        assert(Number.isFinite(item));
      } else {
        assert.equal(typeof item, 'string');
        if (field.pattern) assert(new RegExp(field.pattern).test(item), `Invalid ${field.name}: ${item}`);
        if (field.type === 'image' && item.startsWith('/')) assert(fs.existsSync('public' + item), `Missing image: ${item}`);
        if (field.type === 'date') assert(/^\d{4}-\d{2}-\d{2}$/.test(item) && Number.isFinite(Date.parse(item)));
      }
    }
  }
}
for (const name of sections) {
  const entries = config.content.filter(entry => entry.name === name);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].type, 'file');
  fields(entries[0].fields, JSON.parse(fs.readFileSync(entries[0].path, 'utf8')));
}
const root = path.resolve('dist');
const files = fs.readdirSync(root, { recursive: true }).filter(file => file.endsWith('.html')).map(file => file.replaceAll('\\', '/'));
for (const route of ['index.html', 'en/index.html', 'category/news/index.html', ...sections.map(name => `${name === 'links' ? 'link' : name}/index.html`)]) assert(files.includes(route), `Missing route: ${route}`);
let references = 0;
for (const file of files) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = new URL(link, 'https://local.invalid/' + file);
    if (url.origin !== 'https://local.invalid') continue;
    const destination = path.join(root, decodeURIComponent(url.pathname));
    const target = fs.existsSync(destination) && fs.statSync(destination).isFile() ? destination : path.join(destination, 'index.html');
    assert(fs.existsSync(target), `Broken reference in ${file}: ${link}`);
    if (url.hash) assert(fs.readFileSync(target, 'utf8').includes(`id="${url.hash.slice(1)}"`), `Missing anchor: ${link}`);
    references++;
  }
}
const publications = fs.readFileSync('dist/publication/index.html', 'utf8');
const years = [...publications.matchAll(/data-year="(\d+)"/g)].map(match => Number(match[1]));
assert.deepEqual(years, [...years].sort((a, b) => b - a));
console.log(`PASS: six CMS schemas/data files; ${files.length} routes; ${references} local references; publication year order.`);
