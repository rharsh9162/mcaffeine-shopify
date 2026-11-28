# Part 1 — Beginner-Friendly 2026 Shopify Admin Setup & Testing Guide

This guide matches the **current 2026 Shopify Admin** layout and includes **exact copy-paste values** for every field so you can install, test, and record screenshots/video in ~10 minutes.

---

## Step 1: Open Your Shopify Development Store Admin
1. Go to [partners.shopify.com](https://partners.shopify.com/) → **Stores** → open **`mcaffeine-assignment-dev`** (or log in directly to your dev store's `/admin`).
2. Confirm your store already has sample snowboards/collections (**Products** and **Products → Collections**). *(Because you created it with generated test data, you do **not** need to create products or collections manually.)*

---

## Step 2: Duplicate Your Theme & Add the 4 Code Files
1. In the left sidebar of Shopify Admin, click **Online Store → Themes**.
2. On your current theme (**Dawn**), click the **`...` (three dots)** button → **Duplicate**.
3. Wait ~10 seconds for the duplicate copy to appear under **Theme library**, then click **`...` → Edit code** on the duplicated theme.
4. Create the 4 files below (in Shopify's updated code editor, either click **`+` (New file)** inside each folder or click **Add a new section / snippet / asset**):

| Folder | Filename to Create | Copy & Paste From This Repo |
| :--- | :--- | :--- |
| **sections** | `multipurpose-listing.liquid` | [sections/multipurpose-listing.liquid](./sections/multipurpose-listing.liquid) |
| **snippets** | `multipurpose-card.liquid` | [snippets/multipurpose-card.liquid](./snippets/multipurpose-card.liquid) |
| **assets** | `multipurpose-listing.css` | [assets/multipurpose-listing.css](./assets/multipurpose-listing.css) |
| **assets** | `multipurpose-listing.js` | [assets/multipurpose-listing.js](./assets/multipurpose-listing.js) |

5. Make sure you replace any default starter code inside each newly created file (`Ctrl + A` → paste) and press **`Ctrl + S` (Save)** on all 4 files.

---

## Step 3: Add Sample Blog Posts & Pages (Copy-Paste Ready)

### A. Check / Add Blog Posts
1. In the left sidebar, click **Content → Blog posts** *(if you don't see it under Content, check **Online Store → Blog posts**)*.
2. If you already see 2+ visible posts under **News**, skip to **Step 3B**. Otherwise, click **Create blog post** twice:

**Blog Post 1:**
- **Title:**
  ```text
  5 Winter Layering Tips for Sub-Zero Slopes
  ```
- **Content:**
  ```text
  Start with a moisture-wicking merino base layer, add an insulating mid-layer fleece, and finish with a waterproof breathable shell so you stay warm and dry from first chair to last run.
  ```
- **Excerpt:** *(scroll down → click **Add excerpt**)*
  ```text
  Stay warm and dry on the mountain with a simple three-layer winter system.
  ```
- **Visibility:** Set to **Visible** → click **Save**.

**Blog Post 2:**
- **Title:**
  ```text
  How to Wax and Tune Your Snowboard at Home
  ```
- **Content:**
  ```text
  Regular hot waxing keeps your base fast and protects against dry spots. Clean the base with citrus cleaner, drip all-temperature wax evenly, iron smoothly, and scrape before buffing.
  ```
- **Excerpt:**
  ```text
  Keep your board gliding smoothly all season with this quick home tuning routine.
  ```
- **Visibility:** Set to **Visible** → click **Save**.

### B. Add 2 Pages (you already have `Contact`)
1. Go to **Online Store → Pages** *(or **Content → Pages** depending on your sidebar)*.
2. Click **Add page** twice:

**Page 1:**
- **Title:**
  ```text
  Our Craft & Story
  ```
- **Content:**
  ```text
  Built for riders who care about precision engineering, lightweight cores, and durable all-mountain performance. Every board is tested across powder bowls and groomed runs.
  ```
- **Visibility:** **Visible** → **Save**.

**Page 2:**
- **Title:**
  ```text
  Shipping & Warranty Guide
  ```
- **Content:**
  ```text
  Orders dispatch within 24 business hours with full tracking. Every board includes a 2-year structural manufacturer warranty covering core and edge delamination.
  ```
- **Visibility:** **Visible** → **Save**.

---

## Step 4: Create & Populate the 2 Required Metafields (Part 1.2)

### A. Product Metafield (`custom.highlight_badge`)
1. Click **Settings** (bottom-left gear icon) → **Custom data**.
2. Click **Products → Add definition**.
3. Enter:
   - **Name:** `Highlight Badge`
   - **Namespace and key:** verify it auto-fills as `custom.highlight_badge`
   - **Select type:** **Single line text** (One value) → click **Save**.
4. In the left sidebar, go to **Products** → click **The Complete Snowboard**.
5. Scroll down to the **Metafields** card → next to **Highlight Badge**, paste:
   ```text
   Bestseller
   ```
   Click **Save**.

### B. Collection Metafield (`custom.tagline`)
1. Go back to **Settings → Custom data → Collections → Add definition**.
2. Enter:
   - **Name:** `Collection Tagline`
   - **Namespace and key:** verify it auto-fills as `custom.tagline`
   - **Select type:** **Single line text** (One value) → click **Save**.
3. Go to **Products → Collections** → click **Hydrogen**.
4. Scroll down to **Metafields** → next to **Collection Tagline**, paste:
   ```text
   Top winter essentials
   ```
   Click **Save**.

---

## Step 5: Test All 4 Content Types & Dynamic Sources in Theme Editor

1. Go to **Online Store → Themes**, find your **duplicated** theme, and click **Customize**.
2. On the **Home page**, in the left sidebar under **Template**, click **Add section** → search for and select **Multipurpose Listing**.

### Test 1 — Products Mode
- **Content type:** `Products`
- **Products: Collection:** Select `Automated Collection` (or `Hydrogen`)
- **Heading:** `Featured Gear`
- **Subheading:** `All-mountain favorites with dynamic pricing and stock badges`
- **CTA text:** `Shop all gear`
- **Verify:** Cards show product image, title, price, compare-at price (on discounted items), `Bestseller` metafield badge (on *The Complete Snowboard*), and `Sold out` badge (on *The Out of Stock Snowboard*).
- *Capture Screenshot 1 (Desktop Products view).*

### Test 2 — Collections Mode
- Change **Content type** to `Collections`.
- **Collections: Selected collections:** Pick `Hydrogen` and `Automated Collection`.
- **Heading:** `Shop by Collection`
- **Subheading:** `Curated lineups built for every terrain`
- **Verify:** `Hydrogen` displays your `Top winter essentials` collection metafield tagline!
- *Capture Screenshot 2 (Desktop Collections view).*

### Test 3 — Blog Articles Mode
- Change **Content type** to `Blog articles`.
- **Blog articles: Selected blog:** Select `News`.
- **Heading:** `From the Journal`
- **Subheading:** `Guides, tuning tips, and seasonal stories`
- **Verify:** Cards display featured image (or clean SVG placeholder if absent), published date, article title, excerpt, and link.
- *Capture Screenshot 3 (Desktop Blog articles view).*

### Test 4 — Pages Mode
- Change **Content type** to `Pages`.
- **Heading:** `Helpful Resources`
- **Subheading:** `Learn about our story, warranty, and support`
- Under the **Multipurpose Listing** section in the left sidebar, click **Add Page** 3 times and select `Contact`, `Our Craft & Story`, and `Shipping & Warranty Guide`.
- **Verify:** Page titles, excerpts, clean placeholder images (or custom override images if you pick one), and links appear.
- *Capture Screenshot 4 (Desktop Pages view).*

### Test 5 — Multi-Instance Isolation & Responsive Mobile Check
1. Keep **two** `Multipurpose Listing` sections on the Home page (for example, Section 1 = `Products` with `#FAF7F2` background, Section 2 = `Blog articles` with `#FFFFFF` background).
2. Click **Save** (top-right).
3. Click the **Desktop / Mobile** switcher icon at the top-right of the Theme Editor (or click **`...` → Preview** and open Chrome DevTools `F12` → `Ctrl + Shift + M` at `390px` width).
4. Click **Next (`→`)** on Section 1 and confirm Section 2 does not scroll, and verify horizontal swipe works smoothly on mobile.
5. In Chrome DevTools **Console**, run:
   ```js
   document.documentElement.scrollWidth <= window.innerWidth
   ```
   Confirm it prints `true` (zero page-level horizontal overflow).
- *Capture Screenshot 5 (Two sections + Mobile responsive view).*

### Test 6 — Dynamic Source Binding (Part 1.2)
1. In the Theme Editor top bar, change the template dropdown from **Home page** to **Collections → Default collection**.
2. Click **Add section → Multipurpose Listing**.
3. Click on **Subheading** → click the **Connect dynamic source** icon (database cylinder icon at top-right of the input) → choose **Collection Tagline** (`custom.tagline`).
4. Preview the `Hydrogen` collection and confirm the subheading updates dynamically to `Top winter essentials`!
- *Capture Screenshot 6 (Theme Editor showing Dynamic Source binding).*

---

## Step 6: Quick Captures for Part 2 & Part 3 Submission
Once Part 1 screenshots are saved, capture 2 quick extras while your local servers are running:
1. **Part 2:** Screenshot or Postman export showing `GET /api/products`, `POST /api/products`, `PUT /api/products/:id`, and `POST /api/webhooks/products-update` responses.
2. **Part 3:** Screenshot/screen recording of **[http://localhost:5173](http://localhost:5173)** showing:
   - Multi-store activity list with **IST** timestamps, `Unknown / not supplied by event source` badge, and after-hours IST flag.
   - Clicking an updated activity row to show the **Before / After Field Diff** drawer.
