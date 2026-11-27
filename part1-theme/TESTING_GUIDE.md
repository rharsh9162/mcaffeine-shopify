# Part 1 — Beginner-Friendly Step-by-Step Setup & Testing Guide

Follow this click-by-click guide to install, configure, and test the **Multipurpose Listing** section in a Shopify Development Store and collect the screenshots/recording needed for submission.

---

## Step 1: Open (or Create) a Shopify Development Store
1. Go to [partners.shopify.com](https://partners.shopify.com/) and sign in (or create a free Shopify Partner account).
2. In the left sidebar, click **Stores → Add store → Create development store**.
3. Choose **Create a store to test and build**, give it a name (for example `mcaffeine-assignment-dev`), select **Start with test data** (or an empty store), and click **Create development store**.

---

## Step 2: Duplicate Your Theme & Add the 4 Section Files
Never edit the live theme directly—duplicate it first:

1. In your store's **Shopify Admin**, go to **Online Store → Themes**.
2. On your active theme (typically **Dawn**), click the **`...` (three dots)** button → **Duplicate**.
3. On the duplicated copy, click **`...` → Edit code**.
4. Add the 4 files from `part1-theme/` one by one:

| Folder in Shopify Code Editor | Action | Exact Filename to Create | Copy From |
| :--- | :--- | :--- | :--- |
| **Sections** | Click **Add a new section** | `multipurpose-listing` *(Shopify adds `.liquid`)* | [sections/multipurpose-listing.liquid](./sections/multipurpose-listing.liquid) |
| **Snippets** | Click **Add a new snippet** | `multipurpose-card` *(Shopify adds `.liquid`)* | [snippets/multipurpose-card.liquid](./snippets/multipurpose-card.liquid) |
| **Assets** | Click **Add a new asset → Create a blank file** | `multipurpose-listing` + extension **`.css`** | [assets/multipurpose-listing.css](./assets/multipurpose-listing.css) |
| **Assets** | Click **Add a new asset → Create a blank file** | `multipurpose-listing` + extension **`.js`** | [assets/multipurpose-listing.js](./assets/multipurpose-listing.js) |

5. Make sure you click **Save** (`Ctrl + S`) on each of the 4 files.

> **Tip:** If your new section file already has default boilerplate code when Shopify creates it, select all (`Ctrl + A`) and replace it completely with the contents of `multipurpose-listing.liquid`.

---

## Step 3: Make Sure You Have Test Content to Display
If your store doesn't have enough test items yet, create quick test items in Shopify Admin:

1. **Products** (**Products → Add product**):
   - Create **5–6 products** (so the horizontal slider has enough cards to scroll!).
   - On at least **1 product**, set **Price** = `499` and **Compare-at price** = `599` (tests the Sale badge + strikethrough price).
   - On at least **1 product**, set Inventory quantity to `0` and uncheck *Continue selling when out of stock* (tests the **Sold out** badge).
   - On at least **1 product**, leave out the image (tests the clean SVG placeholder fallback).
   - Set Status = **Active** and ensure they are included in the **Online Store** sales channel.
2. **Collections** (**Products → Collections → Create collection**):
   - Create **3–4 collections** with images and short descriptions, and assign products to them.
3. **Blog & Articles** (**Online Store → Blog posts → Create blog post**):
   - Create **4–5 blog posts** under a blog (e.g., `News`), each with a **Featured image**, **Excerpt**, and **Visible** status.
4. **Pages** (**Online Store → Pages → Add page**):
   - Create **3–4 pages** (e.g., `Our Coffee Story`, `Ingredient Glossary`, `Sustainability`) with short body content and **Visible** status.

---

## Step 4: Create & Populate the Metafield Definitions (Part 1.2)

### A. Product Metafield (`custom.highlight_badge`)
1. Go to **Settings → Custom data → Products**.
2. Click **Add definition**.
3. Fill in:
   - **Name:** `Highlight Badge`
   - **Namespace and key:** `custom.highlight_badge` *(auto-fills from Name, verify it matches)*
   - **Type:** Select **Single line text** (One value).
4. Click **Save**.
5. Go to **Products**, open one of your **in-stock, non-sale** products, scroll to the bottom **Metafields** box, type `Pure Arabica` in **Highlight Badge**, and click **Save**.

### B. Collection Metafield (`custom.tagline`)
1. Go to **Settings → Custom data → Collections**.
2. Click **Add definition**.
3. Fill in:
   - **Name:** `Collection Tagline`
   - **Namespace and key:** `custom.tagline`
   - **Type:** **Single line text** (One value).
4. Click **Save**.
5. Go to **Products → Collections**, open a test collection, scroll to **Metafields**, type `Energizing coffee skincare rituals` in **Collection Tagline**, and click **Save**.

### C. Optional Page Metafields (for Page Card Images & Excerpts)
Because Shopify pages don't have a built-in featured image field:
1. Go to **Settings → Custom data → Pages → Add definition**.
2. Create **Featured Image** (`custom.featured_image`, Type: **File → One file → Images only**).
3. Create **Excerpt** (`custom.excerpt`, Type: **Single line text** or **Multi-line text**).
4. Open one of your pages in **Online Store → Pages**, upload a test image and excerpt in Metafields, and **Save**. *(Alternatively, you can also set them directly inside the Theme Editor's `Page` block settings!)*

---

## Step 5: Test All 4 Content Types in the Theme Editor

1. Go to **Online Store → Themes**, find your duplicated theme, and click **Customize**.
2. On the Home page (or any template), click **Add section** in the left sidebar and choose **Multipurpose Listing**.

### Test 1 — Products Mode
- Set **Content type** = `Products`.
- Select a **Products: Collection** (or pick products in **Products: Curated list**).
- Check:
  - Product image, title, price, compare-at price (when present), Sale / Sold out / Highlight Badge, and link all appear.
  - Change **Desktop items per row** (e.g., `4`), **Maximum items** (`6`), **Card spacing** (`20px`), and **Colors**.
  - Toggle **Enable horizontal slider** ON/OFF and verify it switches cleanly between a scrollable slider and a responsive grid.
  - Toggle **Show previous/next navigation arrows** and **Show View All link**.

### Test 2 — Dynamic Sources (Part 1.2)
1. In the Theme Editor top bar, switch the template dropdown from **Home page** to **Collections → Default collection** (or **Products → Default product**).
2. Add **Multipurpose Listing** to that template.
3. Click on the **Heading** input → click the **Connect dynamic source** icon (cylinder/database icon at the top-right of the field) → pick **Title** (or your custom metafield `Collection Tagline` / `Highlight Badge`).
4. Verify the section heading updates dynamically based on whichever product or collection you preview!

### Test 3 — Collections Mode
- Add or switch a **Multipurpose Listing** section's **Content type** = `Collections`.
- Select 4–5 collections in **Collections: Selected collections**.
- Verify collection images, titles, your `custom.tagline` metafield (or description), and links appear cleanly.

### Test 4 — Blog Articles Mode
- Set **Content type** = `Blog articles`.
- Pick your blog in **Blog articles: Selected blog**.
- Verify featured image, published date, article title, excerpt, and link appear.

### Test 5 — Pages Mode
- Set **Content type** = `Pages`.
- Under the section in the left sidebar, click **Add Page** (`page_item` block) 3–4 times and select your pages.
- Test one block using the page's `custom.featured_image` metafield, one block using the block's **Featured image override**, and one block with **no image** to verify the SVG placeholder fallback.

### Test 6 — Multi-Instance Isolation (Critical Requirement)
1. Keep **two** `Multipurpose Listing` sections on the **same page** (for example: Section 1 = `Products` with `#FAF7F2` background and 4 columns; Section 2 = `Blog articles` with `#FFFFFF` background and 3 columns).
2. Click **Save**, then click the **`...` → Preview** button in the top bar to view the actual storefront outside the editor iframe.
3. Click the **Next (`→`)** arrow on **Section 1**:
   - **Expected:** Only Section 1 scrolls; Section 2 does not move.
   - **Expected:** Section 1's `Previous` button starts disabled (`aria-disabled="true"`), enables after scrolling right, and `Next` disables when reaching the end.

---

## Step 6: Test Responsive Layout, Mobile Swipe, Keyboard & Overflow

1. Open the storefront **Preview** URL in Google Chrome and press **`F12`** (DevTools).
2. Click the **Toggle device toolbar** icon (`Ctrl + Shift + M`).
3. Check 3 viewports:
   - **Desktop (`1280px`):** Displays configured `desktop_columns` per row.
   - **Tablet (`820px`):** Smoothly adapts to ~2.25 cards in slider mode (or 2 columns in grid mode).
   - **Mobile (`390px`):** Displays the configured `Mobile card sizing` (`1`, `1.25` peek, or `2` cards) and lets you drag/swipe horizontally.
4. **Verify zero page-level horizontal overflow:** In Chrome DevTools **Console**, run:
   ```js
   document.documentElement.scrollWidth <= window.innerWidth
   ```
   - **Expected output:** `true` across Mobile, Tablet, and Desktop.
5. **Verify Keyboard Accessibility:**
   - Press `Tab` until focus lands on the carousel track or `Next` button.
   - Press `ArrowRight` and `ArrowLeft` to verify smooth keyboard scrolling.

---

## Step 7: Screenshots / Screen Recording to Save for Submission
Capture and save (for example inside `part1-theme/screenshots/` or your submission folder):
1. Desktop view showing **Products** (with compare-at price + `Highlight Badge` metafield) and **Collections** (`Tagline` metafield).
2. Desktop view showing **Blog articles** and **Pages**.
3. Two instances on the same page with different themes/colors/column counts.
4. Mobile viewport (`390px`) showing horizontal swipe + no page overflow.
5. Shopify Admin screenshots of your **Metafield definitions** (`custom.highlight_badge`, `custom.tagline`) and **Theme Editor Dynamic Source** binding.
