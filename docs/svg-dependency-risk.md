# Accepted SVG dependency findings

Reviewed 2026-12-23. This exception covers only the nine advisories below in the locked Astro SVG optimization chain. The online npm audit reported five affected package entries, including three inherited findings. Reassess monthly and whenever the build or upload paths change.

| Locked package | npm severity | Reported range | Source |
| --- | --- | --- | --- |
| Astro 7.5.2 | Moderate | ≥5.16.0 | Depends on SVGO |
| svgo 4.1.0 | Moderate | ≥2.0.0 | Depends on css-select and css-what |
| css-select 6.0.0 | High | ≤6.0.0 | Depends on css-what and domutils |
| css-what 7.0.0 | Moderate | 2.0.0 through 8.0.0 combined | Three selector advisories |
| domutils 3.2.2 | High | ≤4.0.2 combined | Six document processing advisories |

## Advisory evidence

- **css-what** 8.1.0 fixes [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) for CSS injection, [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) for selector parsing and [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) for serialization stack exhaustion.
- **domutils** 4.1.0 fixes high-severity resource exhaustion in [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) and [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr), and excessive CPU or stack use in [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w), [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762), [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj) and [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp).

## Why current exposure is low

The affected code is in build dependencies. The generated static pages ship none of these libraries. Astro loads SVGO only when the optimizer is enabled and used. The current configuration leaves it disabled and serves images directly from public/images. CMS text and Markdown do not enter the SVG optimizer. The separate News sanitizer dependency uses domutils 4.1.2.

Keep SVG optimization disabled. Limit CMS uploads to local JPEG, PNG and WebP files up to 5 MiB. Before Astro runs, validate media signatures, decode raster data and check developer SVG hashes. After compilation, validate the generated pages and packaged images before upload. Reopen the risk assessment before enabling SVG imports or processing untrusted CSS, XML or SVG with this chain, or if a new advisory changes the exposure.

## Monthly review

1. The laboratory maintainer reviews npm and GitHub Actions Dependabot PRs and security alerts. Run `npm audit --offline=false` against the registry and inspect `npm ls astro svgo css-select css-what domutils`. Investigate new advisories separately. Known findings remain visible without making the raw audit exit code a deployment gate.
2. Check Astro and SVGO releases for support for patched dependencies. SVGO 4.1.0 requires css-select 6 and css-what 7. Avoid forced overrides and npm's proposed downgrade to Astro 5.15.9, which removes the chain by crossing major versions. Review action release tags against their full commit pins when updating.
3. Test a supported upgrade in a separate change using the [full validation sequence](cms-subpages.md). Retire this exception when the locked SVG chain no longer contains the affected versions and the online audit confirms resolution.
