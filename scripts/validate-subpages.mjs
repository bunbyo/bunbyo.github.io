import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parse } from 'yaml';
import { routes, language, localPath, localized, localizedHtml } from '../src/lib/i18n.ts';

const config = parse(fs.readFileSync('.pages.yml', 'utf8'));
// https://pagescms.org/docs/configuration/fields/
const supported = new Set(['string', 'text', 'rich-text', 'code', 'number', 'boolean', 'date', 'select', 'reference', 'image', 'file', 'object', 'block', 'uuid']);
const shared = new Set(['image', 'images', 'date', 'year', 'url', 'doi', 'phone', 'email']);
function schema(fields, context) {
  assert(Array.isArray(fields), 'Missing fields: ' + context);
  assert.equal(new Set(fields.map(field => field.name)).size, fields.length, 'Duplicate field: ' + context);
  for (const field of fields) {
    assert(supported.has(field.type), 'Unsupported type: ' + field.type);
    assert(typeof field.label === 'string' && /[^\x00-\x7F]/.test(field.label), 'Missing Japanese label: ' + field.name);
    if (field.type === 'object') schema(field.fields, context + '.' + field.name);
    if (field.name.endsWith('_en')) {
      const base = fields.find(other => other.name === field.name.slice(0, -3));
      assert(base && base.type === field.type && !field.required, 'Invalid translation pair: ' + field.name);
      assert(!shared.has(base.name), 'Shared field duplicated: ' + base.name);
    }
    if (context !== 'publication.publications' && ['string', 'text', 'rich-text'].includes(field.type) && !shared.has(field.name) && !field.name.endsWith('_en')) {
      assert(fields.some(other => other.name === field.name + '_en'), 'Missing English field: ' + field.name);
    }
  }
}
function values(fields, data, context) {
  for (const field of fields) {
    const value = data?.[field.name];
    if (field.required) assert(value !== undefined && value !== null && value !== '', 'Missing required field: ' + context + '.' + field.name);
    if (value == null || value === '') continue;
    const array = field.list === true || field.type === 'image' && field.options?.multiple;
    if (array) assert(Array.isArray(value), 'Expected array: ' + field.name);
    for (const item of array ? value : [value]) {
      if (field.type === 'object') {
        assert(item && typeof item === 'object');
        values(field.fields, item, context + '.' + field.name);
      } else if (field.type === 'number') assert(Number.isFinite(item));
      else {
        assert.equal(typeof item, 'string', context + '.' + field.name);
        if (field.pattern) assert(new RegExp(field.pattern).test(item), 'Invalid ' + field.name);
        if (field.type === 'image' && item.startsWith('/')) assert(fs.existsSync('public' + item), 'Missing image: ' + item);
        if (field.type === 'date') assert(/^\d{4}-\d{2}-\d{2}$/.test(item) && Number.isFinite(Date.parse(item)), 'Invalid date: ' + item);
      }
    }
  }
}
assert.deepEqual(config.media, { input: 'public/images', output: '/images' });
const expectedEntries = ['news', 'recruit', 'research', 'publication', 'member', 'gallery', 'links', 'access', 'home'];
assert.deepEqual(config.content.map(entry => entry.name).sort(), expectedEntries.sort());
let newsCount = 0;
for (const entry of config.content) {
  schema(entry.fields, entry.name);
  if (entry.name === 'news') {
    assert.equal(entry.type, 'collection');
    assert.equal(entry.path, 'src/content/news');
    for (const file of fs.readdirSync(entry.path).filter(file => file.endsWith('.md'))) {
      const text = fs.readFileSync(path.join(entry.path, file), 'utf8');
      const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
      assert(match, 'Invalid Markdown frontmatter: ' + file);
      values(entry.fields, { ...parse(match[1]), body: match[2] }, file);
      newsCount++;
    }
  } else {
    assert.equal(entry.type, 'file');
    values(entry.fields, JSON.parse(fs.readFileSync(entry.path, 'utf8')), entry.name);
  }
}
// Legacy and partially translated entries must remain usable without migration.
const fixture = { title: '日本語', title_en: 'English', description: '説明', description_en: '  ', nested: [{ name: '名前' }], date: new Date('2026-01-01'), image: '/images/main2.jpg' };
const fallback = localized(fixture, 'en');
assert.equal(fallback.title, 'English');
assert.equal(fallback.description, fixture.description);
assert.deepEqual(fallback.nested, fixture.nested);
assert.equal(fallback.date, fixture.date);
assert.equal(fallback.image, fixture.image);
assert.equal(localized(fixture, 'ja').title, fixture.title);
assert.equal(localized({ title: '旧記事' }, 'en').title, '旧記事');
assert.equal(localized({ description_en: 'English only' }, 'en').description, 'English only');
for (const url of ['/images/main2.jpg', 'https://example.invalid/research/', '//example.invalid/', '#contact']) assert.equal(localPath(url, 'en'), url);
assert.equal(localPath('/access/#contact', 'en'), '/en/access/#contact');
assert.equal(localPath('/en/research/?q=1', 'ja'), '/research/?q=1');
assert.equal(localizedHtml('<a href="/research/">Research</a>', 'en'), '<a href="/en/research/">Research</a>');

const root = path.resolve('dist');
const files = fs.readdirSync(root, { recursive: true }).filter(file => file.endsWith('.html')).map(file => file.replaceAll('\\', '/'));
const routeFile = url => url.replace(/^\//, '').replace(/\/$/, '') + (url === '/' ? '' : '/') + 'index.html';
const expectedRoutes = routes.flatMap(route => ['ja', 'en'].map(lang => routeFile(localPath(route.path, lang))));
assert.deepEqual(files.sort(), expectedRoutes.sort(), 'Unexpected or missing routes');
let references = 0;
const imageSources = html => [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]);
for (const route of routes) {
  const versions = {};
  for (const lang of ['ja', 'en']) {
    const url = localPath(route.path, lang);
    const file = routeFile(url);
    const html = versions[lang] = fs.readFileSync(path.join(root, file), 'utf8');
    assert(html.includes('<html lang="' + lang + '"'), 'Incorrect lang: ' + url);
    assert.equal(language(url), lang);
    const switcher = html.match(/<ul class="language-switcher"[\s\S]*?<\/ul>/)?.[0];
    assert(switcher, 'Missing language switcher: ' + url);
    for (const target of ['ja', 'en']) {
      const anchor = [...switcher.matchAll(/<a\b[^>]+>/g)].find(match => match[0].includes('hreflang="' + target + '"'))?.[0];
      assert(anchor, 'Missing switch: ' + target);
      const href = anchor.match(/href="([^"]+)"/)[1];
      assert.equal(routeFile(href), routeFile(localPath(route.path, target)), 'Wrong switch destination: ' + url);
      assert.equal(anchor.includes('aria-current="page"'), target === lang);
    }
    const nav = html.match(/<nav id="nav-wrap"[\s\S]*?<\/nav>/)?.[0];
    for (const [, href] of nav.matchAll(/href="([^"]+)"/g)) assert.equal(language(href), lang, 'Wrong navigation language');
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const targetUrl = new URL(link, 'https://local.invalid/' + file);
      if (targetUrl.origin !== 'https://local.invalid') continue;
      const destination = path.join(root, decodeURIComponent(targetUrl.pathname));
      const target = fs.existsSync(destination) && fs.statSync(destination).isFile() ? destination : path.join(destination, 'index.html');
      assert(fs.existsSync(target), 'Broken reference in ' + file + ': ' + link);
      if (targetUrl.hash) assert(fs.readFileSync(target, 'utf8').includes('id="' + decodeURIComponent(targetUrl.hash.slice(1)) + '"'), 'Missing anchor: ' + link);
      references++;
    }
    if (route.key === 'home' || route.key === 'news') assert.equal([...html.matchAll(/class="news-entry"/g)].length, route.key === 'home' ? Math.min(6, newsCount) : newsCount);
    if (route.key === 'publication') {
      const years = [...html.matchAll(/data-year="(\d+)"/g)].map(match => Number(match[1]));
      assert.deepEqual(years, [...years].sort((a, b) => b - a));
    }
  }
  assert.deepEqual(imageSources(versions.ja), imageSources(versions.en), 'Images must be shared: ' + route.key);
  if (route.key === 'publication') assert.deepEqual(versions.ja.match(/<article class="publication-entry">[\s\S]*?<\/article>/g), versions.en.match(/<article class="publication-entry">[\s\S]*?<\/article>/g));
}
console.log('PASS: 9 CMS schemas, ' + newsCount + ' News entries, 16 routes and language switches, ' + references + ' local references, shared images/publications, news limits, translation fallback.');
