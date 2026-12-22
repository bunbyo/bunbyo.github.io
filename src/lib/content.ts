/** Only web links and site-relative paths may become clickable CMS links. */
export function contentUrl(value?: string): string | undefined {
  const url = value?.trim();
  if (!url || /[\s\\]/.test(url)) return undefined;
  if (/^\/(?!\/)/.test(url)) return url;
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) ? url : undefined;
  } catch { return undefined; }
}
export function imageUrl(value: string | undefined, fallback: string) {
  return contentUrl(value) || fallback;
}
export function yearsDescending<T>(items: T[], year: (item: T) => number) {
  return [...new Set(items.map(year))].sort((a, b) => b - a);
}
