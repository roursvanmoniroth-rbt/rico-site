# RICO BUNTHOEUN — Product Catalogue & Staff Platform

A public menswear catalogue plus a private staff dashboard, sharing one product database.
It runs **alongside** your existing POS and does not replace it.

- **Public website** (`/`): browse, search, filter by category / colour / size / price, detailed product pages, bag and web orders, Telegram / Messenger / call buttons, shareable links with photo previews. Customers don't need an account. English / Khmer.
- **Staff dashboard** (`/staff`): find any product in seconds (category → colour → size → in stock → branch), share it to customers, stock by Product → Colour → Size → Branch, product and photo management, CSV/Excel import, staff roles, activity log.

Guides: [Admin guide](docs/ADMIN_GUIDE.md) · [Staff guide](docs/STAFF_GUIDE.md)

---

## 1. Technology

| Part | Choice |
|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript |
| Styling | Tailwind CSS, shadcn-style components (in `components/ui`) |
| Database | Supabase PostgreSQL, Row Level Security on every table |
| Auth | Supabase Auth (email + password, accounts created by an admin) |
| Images | Supabase Storage bucket `product-images` (only file paths are stored in the database) |
| Hosting | Vercel |

## 2. Folder structure

```
app/
  (public)/                 Public website: home, /products, /products/[code]
  staff/login/              Staff sign-in
  staff/(app)/              Staff dashboard (protected)
    page.tsx                Overview: stats, quick actions, recent activity
    products/               Advanced search, product detail + stock, new, edit
    categories/ sizes/ colours/ branches/
    stock/                  Stock tables, CSV import, import history
    new-arrivals/ upload/ images/ staff/ settings/ activity/
  staff/stock/export/       CSV export of all stock
components/
  ui/                       Button, inputs, card, dialog
  public/                   Header, footer, product card, gallery, contact buttons
  staff/                    Sidebar, product card, stock table, forms, uploaders
  CatalogFilters.tsx        Shared filter bar (public + staff)
  ShareDialog.tsx           Share button: copy link/details, download photo, phone share, Telegram
lib/
  supabase/                 Server, browser, admin (service role) clients + session middleware
  actions/                  Server actions (all permission-checked and logged)
  i18n/                     English/Khmer text (dict.ts), language switch
  pos/client.ts             POS integration placeholder (structure only)
  image-client.ts           In-browser resize, thumbnails, file-name → product-code matching
supabase/
  migrations/0001_schema.sql   Tables, indexes, security rules, search & import functions
  migrations/0002_storage.sql  Image bucket + storage permissions
  migrations/0003_hardening.sql  Function permissions
  migrations/0004_details_and_orders.sql  Item details, web orders, ordering and payment settings
  seed.sql                     Categories, sizes, colours, settings + DEMO products/branches/stock
  scripts/load-test-3000.sql   Optional: 3,000 generated products to test speed
public/templates/           CSV templates for product and stock imports
docs/                       Admin and staff guides
```

## 3. Database schema

```
categories ─┬─< category_sizes >── sizes
            │
products ───┼─< product_variants (one row per colour × size, SKU e.g. PL-001-BLK-M)
            │        │      └─< branch_stock >── branches      (quantity per branch, version for safe edits)
            │        └─< pos_product_mappings                  (POS item code → variant)
            └─< product_images (front/back/side/fabric/detail/colour, optional colour)
colours ───< product_variants, product_images
auth.users ─ staff_profiles (name, branch, active) ─ user_roles (admin | stock_manager | staff)
activity_logs · site_settings · pos_sync_runs ─< pos_sync_errors
```

Key rules enforced by the database (not just the app):

- Product codes are unique; a colour × size combination exists once per product.
- Quantities can't be negative. Stock edits carry a version number: if someone else saved the same cell first, your save is rejected instead of overwriting theirs.
- **Public visitors** only see Active products, never stock quantities (only "in stock / out of stock"), never draft products, and no prices when "Show prices" is off.
- **Staff** can read everything but change nothing. **Stock managers** can change stock. **Admins** can change everything. Disabled staff lose access immediately.
- The activity log can be written only as yourself and can't be edited or deleted.

Main database functions: `staff_search_products`, `public_search_products`, `public_product_detail`, `set_branch_stock`, `import_stock`, `import_products`, `sync_product_variants`, `dashboard_stats`, `bootstrap_admin`.

**Tested:** the migration and seed were run on PostgreSQL 16 with Supabase-style roles; permissions were checked for visitor/staff/stock manager/admin/disabled accounts. With 3,000+ products (87,000 variants, 260,000 stock rows) searches took 8–85 ms.

## 4. Environment variables

Copy `.env.example` to `.env.local` (local) and add the same in Vercel → Project → Settings → Environment Variables.

| Variable | Where to find it | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page → `anon` `public` key | safe for the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | same page → `service_role` key | **secret** — server only; used only to create/disable staff logins |
| `NEXT_PUBLIC_SITE_URL` | your website address, e.g. `https://www.example.com` | used in shared links and previews |
| `ANTHROPIC_API_KEY` | platform.claude.com → API keys | optional, **secret** — switches on “Write from photo” |
| `POS_API_BASE_URL`, `POS_API_KEY` | from your POS vendor | leave empty until POS integration is built |

## 5. Installation (Supabase)

1. Create a project at supabase.com (choose the Singapore region for Cambodia).
2. **SQL Editor** → paste and run, in order:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_storage.sql`
   3. `supabase/seed.sql` (includes demo products — see step 7)
3. **Authentication → Providers → Email**: keep enabled. **Authentication → Sign In / Up**: turn **off** "Allow new users to sign up" (staff accounts are created by admins only).
4. **Authentication → Users → Add user**: create the owner account (email + password, tick "Auto confirm").
5. SQL Editor: `select public.bootstrap_admin('owner@yourcompany.com', 'Owner Name');`
6. Sign in at `/staff/login`. Create other staff in **Staff Management**.
7. Before launch: rename the demo branches (Branch Management), fill contact details (Settings), and remove demo products:
   `delete from public.products where description_en like 'DEMO PRODUCT.%';`

## 6. Local development

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local      # fill in your Supabase values
npm run dev                     # http://localhost:3000  (staff: /staff)
npm run typecheck               # TypeScript check
npm run build                   # production build
```

## 7. Deployment (Vercel)

1. Push this folder to a GitHub repository.
2. vercel.com → Add New Project → import the repository (framework detected as Next.js).
3. Add the environment variables from section 4. Set `NEXT_PUBLIC_SITE_URL` to the final domain.
4. Deploy. Add your domain in Vercel → Domains.
5. In Supabase → Authentication → URL Configuration, set Site URL to the same domain.

## 8. Performance notes

- Searches, filters, sorting and pagination run inside the database (24 products per page); nothing loads all products at once.
- Photos are resized on the uploader's device (max 1600 px) and a 480 px thumbnail is stored; grids load thumbnails lazily.
- Indexes cover codes, names (including Khmer), categories, prices, variants and branch stock.

## 9. POS integration (future phase)

Ready now: stock CSV/Excel import (`/staff/stock`), CSV export, POS code mapping (Settings), import history with per-row errors, duplicate-row and stale-count protection.

Not built: a live POS connection. That needs the POS vendor's API documentation and credentials. The place to add it is `lib/pos/client.ts`. It should feed the existing `import_stock` function so the same mapping, conflict and logging rules apply. Until then the dashboard always says stock is **not** live POS data.

## 10. Known limits / to review

- Khmer interface text and demo product names were written for you to check. Have a native speaker review `lib/i18n/dict.ts`. Admin-only forms are in English.
- Underwear sizes, and belt/hat sizes if they need more than "Free size", were not specified. Set them in **Product Sizes**.
- Contact details, branches, prices and products in the seed are placeholders. Nothing about your real business was invented.
