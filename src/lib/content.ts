// Local links are site-root relative. Check encoded separators before URL normalization.
export function contentUrl(value?: string): string | undefined {
  if (typeof value !== 'string' || !value || /[\s\\\x00-\x1f\x7f<>"\x60]|%(?![\da-f]{2})|%(?:0[ad]|00)/i.test(value)) return;
  try {
    if (value.startsWith('/')) {
      const path = value.split(/[?#]/, 1)[0];
      if (/^\/\/|%(?:2f|5c|25)/i.test(path) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(decodeURIComponent(path))) return;
      return value;
    }
    if (!/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value)) return;
    const url = new URL(value);
    if (url.hostname && !url.username && !url.password) return value;
  } catch { return undefined; }
}

export function doiUrl(value?: string) {
  return value && /^https:\/\/doi\.org\/[^/?#]/.test(value) ? contentUrl(value) : undefined;
}

// SHA-256 of the reviewed developer assets, with CRLF normalized for Windows.
export const trustedSvg = new Map([
  ['/images/group-placeholder.svg', '3694519e748658c907d90f40f6b8e9b8ba826406ce56512a5527e661804ffa3c'],
  ['/images/lab-mark.svg', '453f2e84fc0358497b30ea9ef53877e3367d6ccf1d64049e9e192931d3837aea'],
  ['/images/map-placeholder.svg', 'cc305a6259411534ece84af6cc298b29f80ceb64102342162547e86a9c2c60ae'],
  ['/images/person-placeholder.svg', 'ca5ad20878464dc2f0461d61f039c5074b54ba01955e8da04051f99a868f4582'],
  ['/images/research-placeholder.svg', 'e02a19fdfc97c05f5edbac0bdbae6aadf1e61a78a021544866c2fa2c6ca57a9f'],
]);
export const maxImageBytes = 5 * 1024 * 1024;

/** Return a decoded public path. Never interpret a CMS string as a filesystem path. */
export function imagePath(value?: string): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/images/') || /%(?:2f|5c)/i.test(value)) return;
  if (trustedSvg.has(value)) return value;
  try {
    const path = decodeURIComponent(value);
    if (!/\.(?:jpe?g|png|webp)$/i.test(path)) return;
    const parts = path.slice('/images/'.length).split('/');
    if (parts.every(part => /^[\p{L}\p{N}_()-][\p{L}\p{N}\p{M} ._()-]*$/u.test(part) && !/[. ]$/.test(part))) return path;
  } catch { return undefined; }
}
export function imageUrl(value: string | undefined, fallback: string) {
  return imagePath(value) ?? fallback;
}
export function yearsDescending<T>(items: T[], year: (item: T) => number) {
  return [...new Set(items.map(year))].sort((a, b) => b - a);
}
