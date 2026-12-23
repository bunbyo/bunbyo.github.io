import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { imagePath, maxImageBytes, trustedSvg } from '../src/lib/content.ts';

// Reject other formats before passing any untrusted bytes to an image decoder.
function rasterFormat(bytes) {
  if (bytes.length < 12) return;
  if (bytes.readUIntBE(0, 3) === 0xffd8ff && bytes.readUInt16BE(bytes.length - 2) === 0xffd9) return 'jpeg';
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.subarray(-12).toString('hex') === '0000000049454e44ae426082') return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP' &&
      bytes.readUInt32LE(4) + 8 === bytes.length) return 'webp';
}

export async function validateImageBytes(url, bytes) {
  if (imagePath(url) !== url || bytes.length > maxImageBytes) throw new Error('Invalid image path or size');
  if (trustedSvg.has(url)) {
    const hash = createHash('sha256').update(bytes.toString('utf8').replaceAll('\r\n', '\n')).digest('hex');
    if (hash !== trustedSvg.get(url)) throw new Error('Changed developer SVG');
    return;
  }
  const expected = path.extname(url).slice(1).toLowerCase().replace(/^jpg$/, 'jpeg');
  if (rasterFormat(bytes) !== expected) throw new Error('Invalid image signature or extension');
  const image = sharp(bytes, { animated: true, failOn: 'warning', limitInputPixels: 50_000_000 });
  if ((await image.metadata()).format !== expected) throw new Error('Unexpected image format');
  await image.stats(); // Force pixel decoding, including truncated payloads with valid headers.
}

export async function validateMedia(root = 'public/images') {
  const files = new Set();
  async function visit(dir, prefix) {
    if (!(await lstat(dir)).isDirectory()) throw new Error('Expected a regular directory: ' + prefix);
    for (const name of await readdir(dir)) {
      const file = path.join(dir, name);
      const url = prefix + '/' + name;
      const stat = await lstat(file);
      if (stat.isDirectory()) {
        await visit(file, url);
        continue;
      }
      if (!stat.isFile() || stat.size > maxImageBytes || imagePath(url) !== url) {
        throw new Error('Unsupported media, symlink or oversized file: ' + url);
      }
      try {
        await validateImageBytes(url, await readFile(file));
      } catch (error) {
        throw new Error('Media check failed for ' + url, { cause: error });
      }
      files.add(url);
    }
  }
  await visit(root, '/images');
  for (const url of trustedSvg.keys()) if (!files.has(url)) throw new Error('Missing developer SVG: ' + url);
  return files;
}
