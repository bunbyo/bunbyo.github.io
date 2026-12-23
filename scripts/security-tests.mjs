import assert from 'node:assert/strict';
import sharp from 'sharp';
import { contentUrl, doiUrl, imagePath, imageUrl } from '../src/lib/content.ts';
import { newsLink, parseNews, renderNews, sanitizeNews } from '../src/lib/news.mjs';
import { validateImageBytes } from './validate-media.mjs';

// In-memory fixtures only. Never put test markup in the content collection or dist.
export async function securityTests() {
  const markup = [
    '<script>blockedText</script>', '<iframe srcdoc="blockedText"></iframe>',
    '<img src="/images/main2.jpg" onerror="blockedText" srcset="https://example.invalid/x">',
    '<a href="java&#x73;cript:blockedText" onclick="blockedText">label</a>',
    '<a href="//example.invalid">label</a>', '<img src="data:image/png;base64,AA==">',
    '<em style="color:red" id="test" class="test">safe</em>',
    '<svg><title>blockedText</title></svg>', '<form><input name="test"></form>',
  ].join('\n\n');
  const clean = sanitizeNews(markup, 'ja');
  assert.match(clean, /<em>safe<\/em>/);
  assert.match(clean, /<img src="\/images\/main2\.jpg"/);
  assert.doesNotMatch(clean, /blockedText|<script|<iframe|<svg|<form|<input|href=|onerror|onclick|srcset|style=|data:/i);

  const article = parseNews('---\ntitle: Test\nbody_en: |\n  **English**\n\n  ' +
    markup.replaceAll('\n', '\n  ') + '\n---\n**日本語**\n\n' + markup, 'fixture');
  for (const lang of ['ja', 'en']) {
    const rejected = new Set();
    const result = await renderNews(article, lang, reason => rejected.add(reason));
    assert.equal(result.bodyLanguage, lang);
    assert(result.html.includes(lang === 'ja' ? '<strong>日本語</strong>' : '<strong>English</strong>'));
    assert.doesNotMatch(result.html, /<(?:script|iframe|form|svg)\b|\son\w+=|javascript:|data:image|srcset=/i);
    assert(rejected.has('active HTML'));
    const valid = await renderNews({ body: [
      '*Hello* [Research](/research/) [Reference](https://example.org/?a=1&b=2)',
      '- list', '![Figure](/images/main2.jpg)', '| A | B |\n|---|---|\n| 1 | 2 |',
      '~~~\n<script>literal</script>\n~~~',
    ].join('\n\n') }, lang, reason => assert.fail(reason));
    assert.equal(valid.bodyLanguage, 'ja');
    assert(valid.html.includes(lang === 'en' ? 'href="/en/research/"' : 'href="/research/"'));
    for (const part of ['<em>Hello</em>', 'https://example.org/?a=1&amp;b=2', '<li>', '<table>', '<code>', '&lt;script&gt;', 'src="/images/main2.jpg"']) {
      assert(valid.html.includes(part), 'Lost Markdown formatting: ' + part);
    }
  }

  for (const url of ['javascript:void(0)', 'data:text/html,test', 'vbscript:test', 'file:///test', 'http://example.org',
    '//example.org', '/\\example.org', 'https://user:pass@example.org', 'https:///host', 'https://', '/%2Fexample.org',
    '/%2e%2e/hidden', '/a/../hidden', 'java\tscript:test', 'https://example.org/%0a']) {
    assert.equal(contentUrl(url), undefined, url);
    assert.equal(newsLink(url, 'en'), undefined, url);
  }
  for (const url of ['#contact', 'mailto:info@example.org', 'tel:+123456789', 'https://example.org/doc']) {
    assert.equal(newsLink(url, 'en'), url);
  }
  assert.equal(doiUrl('https://doi.org.example.org/10.1/test'), undefined);
  assert(doiUrl('https://doi.org/10.1234/sample'));
  for (const src of ['https://example.org/pic.jpg', '//example.org/pic.jpg', '/photo.png', '/images/file.svg',
    '/images/../test.png', '/images/%2e%2e/file.png', '/images/x%2fy.jpg', '/images/%252e%252e/x.png',
    '/images/x\\file.jpg', '/images/file.png?x', '/images/file.png#x', '/images/%00.jpg', '/images/f.jpg.html']) {
    assert.equal(imagePath(src), undefined, src);
    assert.equal(imageUrl(src, '/images/group-placeholder.svg'), '/images/group-placeholder.svg');
  }
  assert.equal(imagePath('/images/研究/写真%201.JPG'), '/images/研究/写真 1.JPG');
  const pixel = sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } });
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const bytes = await pixel.clone().toFormat(ext).toBuffer();
    await validateImageBytes('/images/test.' + ext, bytes);
    await assert.rejects(validateImageBytes('/images/test.' + ext, bytes.subarray(0, 12)));
  }
  await assert.rejects(validateImageBytes('/images/test.jpg', await pixel.png().toBuffer()), /signature/);
  await assert.rejects(validateImageBytes('/images/test.jpg', Buffer.from('ffd8ff00000000000000ffd9', 'hex')));
  await assert.rejects(validateImageBytes('/images/test.png', Buffer.alloc(5242881)), /size/);
  await assert.rejects(validateImageBytes('/images/lab-mark.svg', Buffer.from('<svg/>')), /Changed/);
  console.log('PASS: JA/EN News sanitization, Markdown formatting, URL policy, raster decoding, size and SVG integrity.');
}
