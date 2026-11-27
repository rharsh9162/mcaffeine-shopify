# Part 1 — Reusable Multipurpose Listing Section (Shopify Theme & Frontend)

## Overview

This directory contains a modular, Online Store 2.0–compatible Shopify theme section (`multipurpose-listing`) capable of rendering **Products**, **Collections**, **Blog articles**, or **Pages** in a responsive horizontal slider or CSS grid layout.

### Files
- [sections/multipurpose-listing.liquid](../sections/multipurpose-listing.liquid) — Section markup, dynamic Liquid rendering, CSS variable scoping, and Theme Editor schema.
- [snippets/multipurpose-card.liquid](../snippets/multipurpose-card.liquid) — Content-type-aware card renderer with missing-image SVG fallbacks, compare-at pricing, and metafield support.
- [assets/multipurpose-listing.css](../assets/multipurpose-listing.css) — Scoped styles with zero page-level horizontal overflow (`overflow-x: clip`), responsive breakpoints, and `prefers-reduced-motion` support.
- [assets/multipurpose-listing.js](../assets/multipurpose-listing.js) — Custom Web Component (`<mp-listing-carousel>`) providing multi-instance-safe slider controls, keyboard navigation, `ResizeObserver` state syncing, and Theme Editor block selection.
- [docs/index.example.json](./index.example.json) — Example JSON template demonstrating multiple independent instances on the same page.

---

## Architecture & Key Engineering Decisions

1. **Multi-Instance Safety via Custom Element + CSS Custom Properties**
   - Every section instance wraps its styles in `#mp-listing-{{ section.id }}` with inline CSS variables (`--mp-bg`, `--mp-cols-desktop`, `--mp-gap`, etc.), preventing style bleed between two sections on the same page.
   - JavaScript is encapsulated inside `<mp-listing-carousel>`. Each instance queries only within `this` (`this.querySelector(...)`) and cleans up listeners in `disconnectedCallback()`, preventing duplicate event handlers when Shopify Theme Editor reloads a section (`shopify:section:load`).

2. **Handling Pages & Missing Native `page_list` Schema**
   - Shopify's section schema supports `product_list` and `collection_list`, but does **not** have a `page_list` setting type, and Shopify `page` objects have no built-in `featured_image` property.
   - To solve this cleanly without hardcoding, the section uses repeatable `page_item` blocks (`type: "page"`), paired with optional `custom_image` / `custom_excerpt` block settings and fallback support for page metafields (`custom.featured_image` and `custom.excerpt`).

3. **Unavailable, Unpublished, and Empty Content Handling**
   - `collection.products` automatically excludes unpublished/draft products on the storefront.
   - For curated `product_list`, `collection_list`, and `page_item` blocks, deleted or unpublished references evaluate to `blank` or have an empty `title`; the Liquid loop guards every item with `if item != blank and item.title != blank`.
   - Out-of-stock products remain visible with a clear `"Sold out"` badge (`product.available == false`).
   - If zero valid items remain, the section collapses completely on the live storefront so shoppers never see an empty box, while displaying a helpful configuration notice inside the Theme Editor (`request.design_mode`).

4. **Image Optimization, Performance & Storefront Maintainability**
   - Card images use Liquid's `image_url` filter with `widths: '360, 540, 720, 900'`, responsive `sizes`, `loading="lazy"`, and `decoding="async"`.
   - Media containers enforce explicit `aspect-ratio` (`1 / 1` for products, `4 / 3` for editorial/collection cards) with `object-fit: cover` to eliminate Cumulative Layout Shift (CLS).
   - Zero third-party libraries (no Swiper/jQuery); the entire interactive layer is ~120 lines of native vanilla JavaScript using CSS Scroll Snap (`scroll-snap-type: x mandatory`).

5. **Templates & JSON Section Referencing**
   - Because the schema includes `"presets": [{ "name": "Multipurpose Listing" }]` and does not restrict `enabled_on`/`disabled_on`, merchants can add the section multiple times across any JSON template (`index.json`, `product.json`, `collection.json`, `blog.json`, `article.json`, `page.json`).
   - See [docs/index.example.json](./index.example.json) for how Shopify stores section instances under `"sections"` and renders their sequence via `"order"`.

---

## Shopify Admin Setup & Metafield Configuration (Part 1.2)

### 1. Install Section Files in Your Development Store Theme
1. In **Shopify Admin → Online Store → Themes**, duplicate your active theme (e.g., Dawn) so you edit safely.
2. Click **⋯ → Edit code** (or push via Shopify Theme Editor / GitHub integration):
   - Create `sections/multipurpose-listing.liquid` and paste the contents of [sections/multipurpose-listing.liquid](../sections/multipurpose-listing.liquid).
   - Create `snippets/multipurpose-card.liquid` and paste [snippets/multipurpose-card.liquid](../snippets/multipurpose-card.liquid).
   - Create `assets/multipurpose-listing.css` and paste [assets/multipurpose-listing.css](../assets/multipurpose-listing.css).
   - Create `assets/multipurpose-listing.js` and paste [assets/multipurpose-listing.js](../assets/multipurpose-listing.js).

### 2. Create & Populate Metafield Definitions
In **Shopify Admin → Settings → Custom data**:

1. **Product Metafield Definition**
   - **Name:** `Highlight Badge`
   - **Namespace and key:** `custom.highlight_badge`
   - **Type:** `Single line text`
   - **Use:** Open any test product → scroll to **Metafields → Highlight Badge** → enter e.g. `Pure Arabica` → Save.
   - *(The card snippet automatically renders this badge when present and when the product is in stock and not on sale.)*

2. **Collection Metafield Definition**
   - **Name:** `Collection Tagline`
   - **Namespace and key:** `custom.tagline`
   - **Type:** `Single line text`
   - **Use:** Open any test collection → **Metafields → Collection Tagline** → enter e.g. `Energizing morning coffee rituals` → Save.

3. **Optional Page Metafields (for Page cards)**
   - `custom.featured_image` (`File` — Image)
   - `custom.excerpt` (`Multi-line text` or `Single line text`)

### 3. Using Dynamic Sources in Theme Editor
1. Open **Online Store → Themes → Customize**.
2. Navigate to a **Product** or **Collection** template, click **Add section → Multipurpose Listing**.
3. On settings such as **Heading**, **Subheading**, or **CTA text**, click the **Connect dynamic source** icon (database cylinder) to bind a product/collection metafield or resource field dynamically.

---

## Testing Checklist

For a beginner-friendly, click-by-click walkthrough (creating a dev store, pasting files, setting up metafields, testing all 4 content types, and checking DevTools overflow), see **[TESTING_GUIDE.md](./TESTING_GUIDE.md)**.

- [ ] Switch `Content type` across **Products**, **Collections**, **Blog articles**, and **Pages** and verify all required fields render properly.
- [ ] Add **two instances** of `Multipurpose Listing` on the same page with different colors, gaps, and desktop column counts; verify Next/Prev buttons on Section 1 do not scroll Section 2.
- [ ] Test at Desktop (`>=1024px`), Tablet (`750px–1023px`), and Mobile (`<=749px`) viewports; confirm horizontal swipe works inside the track without causing page-level horizontal scroll (`document.documentElement.scrollWidth <= window.innerWidth`).
- [ ] Test **Prev/Next** disabled states at start and end of the track, plus keyboard `ArrowLeft` / `ArrowRight` when focused on the track or buttons.
- [ ] Test a product/page with **no image** to confirm the SVG placeholder renders cleanly without broken image icons.

## Known Limitations
- Shopify's `page` Liquid drop has no native `featured_image`, so images on Page cards rely on either `page_item` block overrides or the `custom.featured_image` metafield.
- Shopify's Theme Editor does not dynamically hide irrelevant source pickers based on the `content_type` dropdown (`product_list` vs `blog`), so settings are clearly prefixed by content type.
