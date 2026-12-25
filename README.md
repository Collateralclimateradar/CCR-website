# CCR marketing site

A static, bilingual landing page for CCR — Collateral Climate Radar.

## Open it

Open `index.html` (English) or `ar.html` (Arabic) in a browser. No server, install or network connection is needed.
To publish, upload `index.html`, `ar.html` and `assets/` to any static host.

## Before going live

- Set `CONTACT_EMAIL` at the top of `src/build.mjs` (it is a placeholder, `demo@example.com`) and rebuild.
- Have an Arabic-speaking banker read `src/content.ar.mjs`.
- Have the map checked against your own policy on borders and island depiction.

## Edit it

- Text: `src/content.en.mjs` and `src/content.ar.mjs`
- Page structure: `src/build.mjs`
- Styles and behaviour: `assets/css/site.css`, `assets/js/site.js`

Then run `node src/build.mjs` (Node 18+, no dependencies). It rewrites both HTML files, so do not edit those by hand.
The build stops if the two languages do not have the same text keys.

## Identity

Colours, type, the logo and the screens follow the CCR platform (`frontend/css/design-system.css` in CCR-FINAL).
The climate hazard colours are used only for climate hazard levels, and gold only for the logo, its wave on the hero map and the current menu item.
The six example properties are at the top of `src/build.mjs`; every figure on the page is worked out from them.

## Third-party parts, all stored in this repository

- GSAP with ScrollTrigger and SplitText (GSAP standard licence, free for commercial use)
- Inter and IBM Plex Sans Arabic (SIL Open Font License, in `assets/fonts/`)
- Coastline and borders from Natural Earth (public domain), prepared by `src/geo.mjs`
