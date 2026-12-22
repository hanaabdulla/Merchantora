# Website refinement: audit and plan (December 2026)

Branch `redesign/cinematic`. Nothing here is deployed, pushed or merged.

## Stage 1: audit, page by page

| Page | What works | What does not |
|---|---|---|
| Global | Espresso / gold / ivory palette, Marcellus + Hanken, one nav and footer, strong photography | Almost every inner page repeats one recipe: hero → heading row → 4-column numbered grid → circle steps → the same CTA ("Tell us what you're looking for", same text, dim photo). Surfaces barely differ (base vs raised), so long pages have no rhythm. Contact submit is ivory while gold is the primary everywhere else. og:image is relative; no canonical, sitemap or robots; breadcrumb JSON-LD has relative URLs. |
| Home | Cinematic product hero, geographic journey, collection ring | No brand introduction. Nothing presents quality, export or private label. "Approach" is three text columns under a large photo with a label overlapping it; "Who we serve" is a plain text list; the closing enquiry is text only. |
| Products | Band hero, filters, search | Cards are bowl photos on beige with almost no hover. "Beyond the list" and "How we source" repeat the Sourcing page. |
| Product pages (10) | Full-bleed photo heroes, facts, specs, FAQ, enquiry card, prev/next | The bowl photo from the card repeats in the "About the spice" column. Spec "Testing: Moisture, purity, lab reports" and the FAQ quality-check answer are original-site wording, still unconfirmed. |
| Sourcing | Hero, split section with inset photo | Ends with the generic steps, a one-column numbered list and the generic CTA. |
| Quality | Five-stage accordion beside the inspection photo | Split-hero headline wraps over five lines; "Buyer protection" is the generic 4-column grid. |
| Markets & Export | Hero, map | Map is small; "Follow a shipment" uses the blurry upscaled port photo; "Illustrative, with partners" labels read awkwardly; the five shipment stages and the five "Export process" steps say the same thing twice. |
| Private Label | Pinned pack sequence | Generic grid before it and generic steps after it repeat each other. |
| Insights | Conceptual chart, clearly labelled | Hero is a surreal composite (port behind spices). The "Signals" bars carry invented status words (Stable / Watching / Rising / Active). The feature grid repeats what the pane shows. |
| About | Clear copy | Thin: one generic grid and a timeline, no imagery beyond the hero. |
| Contact | Working form (email / WhatsApp), validation, preselected products | "Tell us about the requirement" grid repeats the form fields. |
| 404 | Fine | — |

## Stage 2: plan

**Direction.** Keep the cinematic dark world. Add rhythm with a third surface (warm umber) and an ivory paper band used sparingly, so long pages breathe. Every page gets one signature composition instead of the shared recipe. Spices stay the stars: product cutouts replace repeated bowl photos.

**Design system.** Surface scale `base / raised / umber / deep / paper`; one primary button (gold); card hover with lift, line and arrow; a "ledger" list (large numbered rows) to replace most 4-column grids; three closing compositions (photo, split, typographic) with page-specific copy instead of one repeated CTA.

**Home.** Hero (kept) → brand statement (new, existing copy) → journey → collection → "What we do": four image panels linking to Sourcing, Quality, Markets & Export and Private Label (existing copy) → who we serve (numbered, on the umber band) → closing enquiry with photograph.

**Products.** Remove the steps that duplicate Sourcing; "custom specifications" becomes a split with a photograph; premium cards.

**Product pages.** Product cutout on a lit field instead of the repeated bowl; spec rows unchanged in wording but flagged for confirmation.

**Inner pages.** Sourcing: closing split. Quality: shorter hero headline size, documentation as a ledger. Export: larger map, warehouse photo instead of the blurry port, one shipment sequence (the duplicate steps removed), documents as a ledger. Private Label: intro split with ledger, steps kept. Insights: real (non-composite) hero, signal bars replaced by a plain "what we track" list. About: image-led story band. Contact: duplicate grid removed, gold submit.

**SEO.** `SITE_URL` (default `https://merchantora.in`, to be confirmed) for canonical, absolute og:image and breadcrumb URLs; `sitemap.xml` and `robots.txt`.

**Mobile.** Every new composition stacks to one column; panels keep a 4:5 crop; tap targets ≥ 44 px.

**Priority.** Design system → Home → Products and product pages → inner pages → SEO → QA at 375, 390, 430, 768, 1024, 1440, 1920 in Chromium and WebKit.

## Stage 3: homepage visual refinement (22 December 2026)

**Order.** Hero (multi-spice collection) → brand statement → product portfolio (ten cards, ring, full-range list on ivory) → sourcing and origin (journey) → quality (forest green, five stages, link to Quality) → private label (ivory, unbranded pouches, link to Private Label) → closing enquiry with who we serve.

**Rhythm.** Dark and light alternate: charcoal hero and statement, ivory range list, dark journey, forest quality, ivory private label, dark close. Palette tokens: forest `--forest-950/900/800`, charcoal `--ink-dark`, gold `--gold`/`--gold-deep`, ivory paper.

**Removed.** The four capability panels and the separate buyers band (the buyers now sit in the closing).

**Imagery.** Cinnamon appears once in the hero as one pouch among seven, and as its own product card; the cinnamon-led flatlay is not used. Every product card shows its own spice.

## Stage 4: premium refinement (22 December 2026, approved direction)

**Heroes.** One shared photo hero for Home and Private Label, with different stories. Home: the supplied spice arrangement, the picture on the right, feathered into forest green (composition B of three mocked up). Private Label: the packaging photograph wide across the frame, replacing the CSS pouches. The masters were upscaled 2x so both stay sharp on high-density screens.

**Product discovery.** Home: one catalogue on ivory (plant-part filters and ten cards), replacing the carousel, the ring and the separate list. Products: search, then a sticky bar with the family filters and an A to Z row (on phones, two menus: family and "Go to a spice"); choosing a spice that a filter hides shows the whole range first. Product pages: a bar under the hero with "All spices", the position in the range and the previous and next spice by name; the related row is labelled "Same family" when it is.

**System.** `--fs-hero` for every page hero headline, `--fs-display` for feature headings (statement, chapter sections, closings), `--fs-h2` and `--section` for the rest.

**Turmeric** appears only in atmospheric photographs and is not named or listed as a product.

## Needs confirmation from Merchantora

- Production domain (canonical URLs use `https://merchantora.in` until confirmed).
- Spec row "Testing: Moisture, purity, lab reports" and the FAQ answer about quality checks (original-site wording).
- Product origins (hidden while `originsConfirmed` is false), cassia botanical name.
- Rights to the supplied December photographs (several look generated); the factory and workshop photos are captioned as representative.
- Final Vietnam / Indonesia / Kerala photography; logo SVG; legal and social links.
