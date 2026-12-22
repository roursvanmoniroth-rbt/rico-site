# Administrator guide

Sign in at **/staff/login**. Admins see every menu item.

## First-time setup (in this order)
1. **Settings** — brand name, currency, show/hide prices, Telegram username, Messenger page, phone, address, opening hours. Empty fields are hidden on the website.
2. **Branch Management** — rename the demo branches to your real ones (name EN/KM, short code such as `BR-A`, address, phone). Deactivate any you don't need. The branch **code** is what stock files use.
3. **Colours** — check names (EN/KM), swatch colour and the short code (`BLK`, `WHT`…). Codes appear in SKUs and photo file names.
4. **Product Sizes** — tick which sizes each category uses. Add new labels (e.g. `4XL`, `46`) under "All size labels". Underwear sizes are not set yet.
5. **Categories** — rename or reorder. Untick "Visible" to hide a category from the website.
6. **Staff Management** — create an account for each employee: name, email, temporary password, role and branch.
7. Remove the demo products (see README, step 7).

## Roles
| Role | Can do |
|---|---|
| Staff | Search products, view photos, check stock, share products |
| Stock Manager | Staff + edit stock, import stock files, view activity log |
| Admin | Everything: products, photos, categories, branches, staff, settings |

To stop someone's access, click **Disable**. Their sign-in is blocked immediately and their history stays in the log. You can't remove your own admin access, so another admin must do it.

## Adding products
- **One product:** All Products → **Add product**. Enter the code (unique, e.g. `PL-001`), names, category, price and status, then choose colours and sizes. Each colour × size combination is stored separately. After saving, upload photos on the same page.
- **Many products:** **Product Upload** → download the template → fill it in Excel → upload the `.xlsx` (or a CSV saved as "CSV UTF-8" so Khmer text is kept). Existing codes are updated, not duplicated. Rows with problems are listed and skipped, and the rest still import.
- **Status:** *Active* = on the website. *Draft* = staff only. *Archived* = hidden but kept. **Delete** removes the product and its stock records permanently; its photos move to the Image Library.

## Photos
- On a product's **Edit** page: choose the photo type (front, back, side, fabric close-up, detail, colour variation) and optionally a colour, then **Upload photos**. Use ★ to set the main photo, ⟳ to replace a file, **Unlink** to move a photo back to the library, or delete it.
- **Image Library** → bulk upload from a computer or phone. Name files with the product code and they link automatically:
  `PL-001.jpg`, `PL-001_back.jpg`, `PL-001_BLK_front.jpg`, `PL-001 (2).jpg`.
  Photos that don't match a code are kept as **Unlinked**. Select them, type a product code, then **Link to product**.
- Photos are shrunk on your device before uploading, so phone uploads are quick.

- **Detail pictures:** press **Add detail pictures** to add close-ups (stitching, button, fabric, size chart). They show large and uncropped under the item, and customers can tap to enlarge. Photos of type *Detail* or *Fabric close-up* are detail pictures; all other types show in the gallery at the top.

## Item details
- On a product's **Edit** page, fill in *Details* (one per line), *Fabric*, *Size & fit* and *Care* in English and Khmer. Empty parts are hidden on the website.
- **Write from photo** drafts the description and details from the main photo. It only fills in the form: check the text, add fabric and care from the label, then **Save changes**. A photo can't prove what a fabric is made of.
- This button needs an Anthropic API key: create one at platform.claude.com, then add it in Vercel → Project → Settings → Environment Variables as `ANTHROPIC_API_KEY` and redeploy. Each draft is billed to that Anthropic account. It uses Claude Opus 5.6, which keeps requests for 30 days, and moves to another Claude model if a request is declined.
- A price of **0** means "no price yet": customers see *Price on request* and can't add the item to their bag.

## Web orders
- **Settings → Ordering** turns ordering on the website and on Telegram on or off. When both are on, the customer chooses.
- **Settings → Payment for web orders:** switch cash on delivery and bank transfer / KHQR on or off, and add your bank details and KHQR picture. The website does not collect or check payments.
- New orders appear under **Web Orders** (the green number counts new ones; reload the page to refresh it). Call the customer, then press **Confirm**, and **Mark completed** when it is delivered. All staff can see orders.
- **Alerts on the staff page:** press the bell at the top (*Order sound*) and allow notifications. While a staff page is open, each new order shows a message and plays a sound within about 20 seconds. After reloading the page, tap it once so the browser allows sound.
- **Alerts on Telegram:** create a bot with @BotFather, add its token in Vercel as `TELEGRAM_BOT_TOKEN` and redeploy. Add the bot to your staff group, send `/start` in the group, then use **Settings → Telegram alerts for web orders → Find my group**.
- Orders do not change stock. Update stock when you sell the item.

## Stock
- Open a product (or **Stock Availability** → search) → choose a colour → type the counts in the Size × Branch table → **Save**. Changed cells turn gold. Zero shows in red.
- If someone else saved the same product while you were typing, your save is refused and the table reloads. Check the numbers and save again.
- **Import stock from file:** columns `code, colour, size, branch, quantity, as_of`. `code` can be the product code (plus colour and size), the SKU (`PL-001-BLK-M`), or a mapped POS code. Results and row errors appear under **Import history**.
- **Export CSV** downloads every product/colour/size/branch quantity.
- Stock is not live POS data until a POS connection is built.

## Layout
**Layout** (Admin only): move, hide or show the sections of the home page and the item page; choose the banner item or upload your own banner picture; change the banner text in English and Khmer; choose how many items show per row. Press **Save layout** to update the website. **Back to the original layout** fills in the standard layout; save to use it.

## Homepage
**New Arrivals** page: switch products in or out of *New Arrivals*, *Featured* and *Best Sellers*. Changes show on the homepage within about a minute.

## Activity log
Logs sign-ins, product creates/edits/price changes, stock edits and imports, photo uploads and deletions, staff changes and settings changes, with who did each one and when.
