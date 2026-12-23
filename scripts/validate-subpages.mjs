import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parse } from 'yaml';
import { routes, language, localPath, localized } from '../src/lib/i18n.ts';
import { contentUrl, doiUrl, imagePath, maxImageBytes } from '../src/lib/content.ts';
import { newsLink, parseNews, renderNews } from '../src/lib/news.mjs';
import { validateMedia } from './validate-media.mjs';
import { securityTests } from './security-tests.mjs';

const phase = process.argv[2] ?? 'all';
assert(['all', 'prebuild', 'security', 'postbuild'].includes(phase) && process.argv.length <= 3, 'Expected prebuild, security, postbuild or all');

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
function values(fields, data, context, images) {
  for (const field of fields) {
    const value = data?.[field.name];
    if (field.required) assert(value !== undefined && value !== null && value !== '', 'Missing required field: ' + context + '.' + field.name);
    if (value == null || value === '') continue;
    const array = field.list === true || field.type === 'image' && field.options?.multiple;
    if (array) assert(Array.isArray(value), 'Expected array: ' + field.name);
    for (const item of array ? value : [value]) {
      if (field.type === 'object') {
        assert(item && typeof item === 'object');
        values(field.fields, item, context + '.' + field.name, images);
      } else if (field.type === 'number') assert(Number.isFinite(item));
      else {
        assert.equal(typeof item, 'string', context + '.' + field.name);
        if (field.pattern) assert(new RegExp(field.pattern).test(item), 'Invalid ' + field.name);
        if (field.type === 'image') assert(images.has(imagePath(item)), 'Invalid or missing image: ' + context);
        if (field.name === 'url') assert(contentUrl(item), 'Invalid link: ' + context);
        if (field.name === 'doi') assert(doiUrl(item), 'Invalid DOI URL: ' + context);
        if (field.type === 'date') assert(/^\d{4}-\d{2}-\d{2}$/.test(item) && Number.isFinite(Date.parse(item)), 'Invalid date: ' + item);
      }
    }
  }
}

const imageSources = html => [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]);

async function validateSources() {
  const images = await validateMedia();
  const config = parse(fs.readFileSync('.pages.yml', 'utf8'));
  assert.deepEqual(config.media, {
    input: 'public/images', output: '/images', extensions: ['jpg', 'jpeg', 'png', 'webp'], maxsize: maxImageBytes,
  });
  // Trusted developer SVGs can appear in templates, but Pages CMS rejects them in saved fields.
  const cmsImages = new Set([...images].filter(url =>
    config.media.extensions.includes(path.extname(url).slice(1).toLowerCase())
  ));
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
        const article = parseNews(text, file);
        values(entry.fields, article, file, cmsImages);
        for (const lang of ['ja', 'en']) {
          const { html } = await renderNews(article, lang, reason => assert.fail('Rejected ' + reason + ' in ' + file + ' (' + lang + ')'));
          for (const src of imageSources(html)) assert(cmsImages.has(imagePath(src)), 'Invalid or missing inline image: ' + file);
        }
        newsCount++;
      }
    } else {
      assert.equal(entry.type, 'file');
      values(entry.fields, JSON.parse(fs.readFileSync(entry.path, 'utf8')), entry.name, cmsImages);
    }
  }
  console.log('PASS: 9 CMS schemas, ' + newsCount + ' News entries and ' + images.size + ' source media files.');
}

async function validateSecurity() {
  await securityTests();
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
  assert.equal(newsLink('/research/', 'en'), '/en/research/');
}

async function validateSite() {
  const newsCount = fs.readdirSync('src/content/news').filter(file => file.endsWith('.md')).length;
  const images = await validateMedia('dist/images');
  const root = path.resolve('dist');
  const files = fs.readdirSync(root, { recursive: true }).filter(file => file.endsWith('.html')).map(file => file.replaceAll('\\', '/'));
  const routeFile = url => url.replace(/^\//, '').replace(/\/$/, '') + (url === '/' ? '' : '/') + 'index.html';
  const expectedRoutes = routes.flatMap(route => ['ja', 'en'].map(lang => routeFile(localPath(route.path, lang))));
  assert.deepEqual(files.sort(), expectedRoutes.sort(), 'Unexpected or missing routes');
  let references = 0;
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
      for (const src of imageSources(html)) assert(images.has(imagePath(src)), 'Unverified image in ' + file);
      for (const [, link] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
        assert(newsLink(link, lang), 'Unsafe URL in ' + file);
        const targetUrl = new URL(link, 'https://local.invalid/' + file);
        if (targetUrl.origin !== 'https://local.invalid') continue;
        const destination = path.join(root, decodeURIComponent(targetUrl.pathname));
        assert(destination.startsWith(root + path.sep) || destination === root, 'Outside dist: ' + file);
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
    // Inline Markdown illustrations may differ. CMS image fields must stay shared.
    const sharedImages = html => imageSources(html.replace(/<div lang="(?:ja|en)">[\s\S]*?<\/div>/g, ''));
    assert.deepEqual(sharedImages(versions.ja), sharedImages(versions.en), 'Images must be shared: ' + route.key);
    if (route.key === 'publication') assert.deepEqual(versions.ja.match(/<article class="publication-entry">[\s\S]*?<\/article>/g), versions.en.match(/<article class="publication-entry">[\s\S]*?<\/article>/g));
  }
  console.log('PASS: ' + files.length + ' routes and language switches, ' + references + ' local references, ' + images.size + ' built media files, shared images/publications and News limits.');
}

if (phase === 'all' || phase === 'prebuild') await validateSources();
if (phase === 'all' || phase === 'security') await validateSecurity();
if (phase === 'all' || phase === 'postbuild') await validateSite();
