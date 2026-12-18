# Merchantora website

A static site with no runtime dependencies, framework or build step needed to host it. Upload the folder to any static host.

## Structure

| Path | What it is |
| --- | --- |
| `index.html`, `products.html`, `sourcing.html`, … | Generated pages (do not edit by hand) |
| `products/<slug>.html` | One detail page per product (10) |
| `assets/css/site.css` | Design system: tokens, components, scenes |
| `assets/js/site.js` | Shared behaviour: nav, reveals, filters, enquiry form, hero video |
| `assets/js/scenes.js` | Animated scenes (loaded only on pages that use them) |
| `assets/img/` | Responsive WebP photography; `sprites/` holds transparent spice objects |
| `assets/video/` | Hero loop (WebM + MP4) and posters |
| `scripts/data.mjs` | **Edit content here**: company details, products, image metadata |
| `scripts/build.mjs` | Page templates; regenerates every page |

## Editing

```sh
node scripts/build.mjs   # regenerate all pages after editing scripts/data.mjs or build.mjs
```

Content rules are documented at the top of `scripts/data.mjs`. Grades, packing and testing use the original site's wording, and origins are labelled indicative.

## Verifying

```sh
npm install                    # dev tools only (sharp, playwright-core)
npx playwright-core install chromium
npm run serve                  # http://127.0.0.1:4321
node scripts/verify.mjs        # every page, desktop + mobile: console errors, 404s, broken links, overflow
node scripts/verify-functional.mjs   # filters, navigation, enquiry form, menu, reduced motion
node scripts/verify-scenes.mjs desktop   # screenshots of each animated scene → .verify/scenes/
```

`npm run sprites` re-renders the spice sprites (`scripts/render-sprites.mjs`).

## Enquiries

There is no backend. The enquiry form validates input, then opens the visitor's email app (to info@merchantora.in) or WhatsApp with the enquiry pre-filled. To collect submissions server-side instead, point the form at a form service and keep the existing validation.
