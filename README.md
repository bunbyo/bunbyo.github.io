# Laboratory website prototype

Unofficial, fictional laboratory website built with Astro and plain CSS. The desktop layout follows the supplied local reference files; no reference HTML/CSS files are stored in this repository. No affiliation with a real university is implied.

## Local development

```sh
npm.cmd install
npm.cmd run dev -- --background
npm.cmd run astro -- dev status
npm.cmd run astro -- dev logs
npm.cmd run astro -- dev stop
npm.cmd run build
```

## Content and routes

- Pages CMS continues to manage `src/content/news/*.md` using the unchanged `.pages.yml` fields: `title`, `date`, optional `image`, and Markdown body.
- The homepage shows the six newest entries; `/category/news/` shows the complete archive. Undated entries sort last. The existing `test.md` is preserved. Five `sample-*.md` entries are fictional and can be edited or removed through the CMS.
- The original navigation paths are retained: `/`, `/category/news/`, `/research/`, `/publication`, `/member`, `/gallery`, `/link/`, plus `/access/` and `/en/`.
- Unfinished sections, including English, are clearly marked placeholders. Contact information is fictional and no contact form sends messages.
- Shared components live in `src/components/`, the layout in `src/layouts/BaseLayout.astro`, and styles in `src/styles/global.css`.
- `public/images/main2.jpg` is the sole original photographic/scientific image used by the prototype. Other displayed images are neutral local SVGs. Only approved, fictional or neutral media should be added through the CMS.
- Pages carry a visible unofficial label and `noindex, nofollow`. The existing GitHub Pages workflow is unchanged; pushing to `main` still triggers deployment.
