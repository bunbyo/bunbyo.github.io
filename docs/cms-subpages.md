# Subpage editing

Open the matching singleton in Pages CMS: 研究内容, 研究業績, メンバー, ギャラリー, 関連リンク or アクセス. All content is stored in the corresponding JSON file in `src/content/`.

- Research: add/remove/reorder sections and their images; edit headings, descriptions, image descriptions and captions.
- Publication: add/remove publications and edit year, authors, title, journal details and optional full DOI URL. The site automatically groups years newest first. Within a year, CMS list order is preserved. Fictional examples deliberately have no DOI.
- Member: add/remove/reorder categories and members. Profile images are optional; rows without an image retain the table layout.
- Gallery: add events with a title, date and multiple images. Events are sorted newest first and grouped by year. Clicking a thumbnail opens an enlargement; Escape or the close button dismisses it. Without JavaScript, the image link still works.
- Links: add categories and named links. Use an HTTP(S) URL or a site-relative path such as `/research/`.
- Access: edit location/contact details, the local map image, and directions. Multi-line text retains its line breaks.

Use the existing media library for uploads. Keep the prototype content fictional and use neutral images. Existing News and Recruit entries are unchanged. English remains a placeholder.

Local checks (no additional dependencies):

```sh
npm.cmd run build
node scripts/validate-subpages.mjs
```

Saving content follows the existing Pages CMS/GitHub workflow. Repository changes must be published through that workflow before they appear on the deployed static site.
