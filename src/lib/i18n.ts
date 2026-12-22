export type Language = 'ja' | 'en';
export const routes = [
  { key: 'home', path: '/', label: 'Home', icon: 'home' },
  { key: 'news', path: '/category/news/', label: 'News', icon: 'news' },
  { key: 'research', path: '/research/', label: 'Research', icon: 'research' },
  { key: 'publication', path: '/publication', label: 'Publication', icon: 'publication' },
  { key: 'member', path: '/member', label: 'Member', icon: 'member' },
  { key: 'gallery', path: '/gallery', label: 'Gallery', icon: 'gallery' },
  { key: 'links', path: '/link/', label: 'Links', icon: 'link' },
  { key: 'access', path: '/access/', label: 'Access', icon: 'access' },
] as const;
export function language(path: string): Language { return /^\/en(?:\/|$)/.test(path) ? 'en' : 'ja'; }
export function japanesePath(path: string) { return path.replace(/^\/en(?=\/|$)/, '') || '/'; }
export function localPath(path: string, lang: Language) {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const match = path.match(/^([^?#]*)(.*)$/)!;
  const base = japanesePath(match[1]);
  if (!routes.some(route => route.path.replace(/\/$/, '') === base.replace(/\/$/, ''))) return path;
  return (lang === 'en' ? '/en' + (base === '/' ? '/' : base) : base) + match[2];
}
/** Existing keys are Japanese. Missing/blank _en fields fall back independently. */
export function localized<T>(data: T, lang: Language): T {
  if (Array.isArray(data)) return data.map(item => localized(item, lang)) as T;
  if (!data || typeof data !== 'object' || data instanceof Date) return data;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key.endsWith('_en')) continue;
    const english = (data as Record<string, unknown>)[key + '_en'];
    output[key] = lang === 'en' && typeof english === 'string' && english.trim() ? english : localized(value, lang);
  }
  // English-only optional fields (e.g. a newly added description).
  if (lang === 'en') for (const [key, value] of Object.entries(data)) {
    if (key.endsWith('_en') && typeof value === 'string' && value.trim()) output[key.slice(0, -3)] = value;
  }
  return output as T;
}
export function localizedHtml(html: string, lang: Language) {
  return html.replace(/href=(['"])(\/[^'"]*)\1/g, (_, quote, url) => `href=${quote}${localPath(url, lang)}${quote}`);
}
const ja = {
  institution: '架空大学大学院生命科学研究院', lab: '分子生命解析学',
  prototype: '非公式プロトタイプ / Unofficial prototype', siteTitle: '分子生命解析学 — 非公式プロトタイプ',
  description: '架空の分子生命解析学研究室の非公式ウェブサイトプロトタイプ。実在の大学・研究室とは関係ありません。',
  skip: '本文へ移動', navigation: 'メインナビゲーション', pageNavigation: 'ページ移動', more: '続きを見る',
  news: 'お知らせ', newsIntro: '非公式プロトタイプのお知らせ一覧です。「サンプル」と記載した記事は架空の情報です。',
  undated: '日付未定', noNews: 'お知らせは準備中です。', close: '閉じる ×', enlarge: '画像を拡大', closeImage: '拡大画像を閉じる',
  portrait: 'プロフィール画像', map: 'アクセス案内図',
  heroAlt: '脂質膜と人体のイメージ：脂質酸化の解析から健康・疾患の研究へ',
  footerAddress: '〒000-0000 サンプル県みらい市研究町1-2-3', footerPhone: '000-000-0000（架空）',
  disclaimer: '非公式プロトタイプ・実在の機関とは無関係です', fallback: '',
};
const en: typeof ja = {
  institution: 'Example University · Life Sciences', lab: 'Molecular Life Science',
  prototype: 'Unofficial prototype', siteTitle: 'Molecular Life Science — Unofficial prototype',
  description: 'An unofficial website prototype for a fictional laboratory, with no affiliation to any real institution.',
  skip: 'Skip to content', navigation: 'Main navigation', pageNavigation: 'Page navigation', more: 'Read more',
  news: 'News', newsIntro: 'Updates from this unofficial prototype. Entries marked Sample are fictional.',
  undated: 'Date pending', noNews: 'News is being prepared.', close: 'Close ×', enlarge: 'Enlarge image', closeImage: 'Close enlarged image',
  portrait: 'Profile image', map: 'Access map', heroAlt: 'Lipid membranes and a human silhouette: from lipid analysis to health and disease.',
  footerAddress: '1-2-3 Research Town, Sample City (fictional)', footerPhone: '000-000-0000 (fictional)',
  disclaimer: 'Unofficial prototype. Not affiliated with any real institution.', fallback: 'Content without an English translation is shown in Japanese.',
};
export const interfaceText = (lang: Language) => lang === 'en' ? en : ja;
