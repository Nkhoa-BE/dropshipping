# UI/UX Audit & Optimization Plan — Dropship Assistant (frontend)

- **Date:** 2026-11-14
- **Scope:** `frontend/` (React 18 + Vite, hand-written CSS tokens, light and dark themes), seller and admin areas
- **Method:** static code review against the *ui-ux-pro-max* skill (design-system recommendation, UX guidelines, web/a11y rules, pre-delivery checklist), WCAG contrast calculations for suspect colour pairs, and a production build to measure bundle size. Nothing was viewed in a running browser, because the app needs the backend and a login. Phase 5 covers checking the result in a real browser.

---

## 1. Summary

The frontend starts from a solid base. These parts already meet the skill's checklist and should be kept:

- Colour tokens with a complete dark theme, and per-area accents (orange for sellers, blue for admin) driven by one `--accent` variable.
- `:focus-visible` rings, `prefers-reduced-motion` support, `tabular-nums` for money, skeleton loaders, and empty/error states that offer a way to recover.
- SVG icon set (`Icon.jsx`), real `<label>`s, `role="alert"` on form errors, filter, sort and page state kept in the URL, and most interactive controls at 40px or larger.
- Be Vietnam Pro font. The skill's typography data lists it as the top choice for Vietnamese UI ("Vietnamese Friendly"), so **keep it**. The generic dashboard suggestion (Fira Sans/Fira Code) is a poor fit for Vietnamese diacritics.

**The remaining problems fall into three groups:**

1. **Accessibility gaps in shared components** (Modal, Field, Toast, and ARIA roles on menus and tabs). Because these components are reused everywhere, each fix improves every screen.
2. **Navigation and information architecture.** On mobile the sidebar becomes a horizontally scrolling strip. The category mega-menu is 93% empty placeholders. Primary actions are duplicated. Unsaved edits can be lost silently.
3. **Design-system debt.** `pages.css` has accumulated several layers of override patches. There are 19 font sizes, 11 radius values and 61 hard-coded hex colours outside the tokens, and the whole app ships as a single 339 kB JS bundle.

### Design-system direction (from the skill)

| Aspect | Skill recommendation | Decision for this project |
|---|---|---|
| Style | **Data-Dense Dashboard**: KPI cards, tables, minimal ornament, filtering everywhere | Adopt for Dashboard, Products and Admin |
| Pattern | **Marketplace / Directory**: search-first, categories, featured listings | Adopt for Catalog (Kho sản phẩm) only |
| Palette | Blue data and amber highlights (#1E40AF / #F59E0B) | **Keep** the current orange (seller) and blue (admin) identity. It already passes AA. Keep revenue blue and cost slate for charts. |
| Typography | Fira Sans / Fira Code (generic dashboard) vs **Be Vietnam Pro** (Vietnamese) | **Keep Be Vietnam Pro.** Add a type scale (see P4). |
| Anti-patterns | Ornate design, missing filters | The marketing hero on Catalog is the main "ornate" offender (see U3) |

---

## 2. Findings

Severity: **High** means it blocks some users or loses data. **Medium** means real friction or a WCAG miss. **Low** means polish or maintainability.

### A. Accessibility & interaction (shared components)

| # | Sev | Finding | Where | Fix |
|---|---|---|---|---|
| A1 | High | **Modal has no focus trap, does not return focus to its trigger, and does not lock background scroll.** Tab moves out of the drawer or confirm dialog into the page behind it. When it closes, focus lands on `<body>`. It uses `aria-label` rather than `aria-labelledby`. Every drawer form, `ConfirmDialog` and `AdoptDialog` inherit this. | `components/Modal.jsx:11-23` | Trap Tab and Shift+Tab inside the dialog, remember `document.activeElement` on open and restore it on close, set `overflow:hidden` on `<body>` while open, and point `aria-labelledby` at the `<h2>`. Also block Esc and overlay-click while `ConfirmDialog` is busy. |
| A2 | High | **Form errors are not linked to their inputs.** `Field` shows the error text but never sets `aria-invalid` or `aria-describedby`, and hints are not linked either. `required` is only a visual asterisk. Screen-reader users hear "Email, edit text" with no error. | `components/Field.jsx:2-13` | Have `Field` generate `${id}-err` and `${id}-hint` ids and inject `aria-invalid`, `aria-describedby` and `aria-required` into the child (via `cloneElement`, or by exposing the props). |
| A3 | High | **ARIA widget roles without the matching keyboard behaviour.** The category menu and account menu use `role="menu"`/`menuitem` but have no arrow-key navigation. The account "menu" also contains stat cards and plain links. Product tabs use `role="tablist"`/`tab` on router links with no arrow keys and no `aria-controls`. Screen readers announce widgets whose keyboard model does not match. | `CategoryMenu.jsx:65-70`, `AccountMenu.jsx:39-57`, `ProductDetailPage.jsx:104-111` | Use simpler, correct patterns. Menus become a **disclosure** (button with `aria-expanded` plus a normal list of links). Tabs become `<nav aria-label>` links with `aria-current="page"`, since each tab is its own URL. |
| A4 | Medium | **Toasts.** Errors are announced through `role="status"` (polite). Every toast disappears after 4 s, with no close button and no pause on hover or focus. Error toasts, such as an admin unlock failure (`AdminUsersPage.jsx:31`), can vanish before they are read. The status icons are text glyphs (`✓ ! i`). | `components/Toast.jsx:10-25` | Use separate live regions: `role="alert"` for errors and `role="status"` for the rest. Keep success/info at about 5 s. Keep errors until dismissed, or at least 8 s. Add a close button and pause on hover/focus. Use `Icon` SVGs. |
| A5 | Medium | **Contrast failures** (measured): `.faint` text `#9CA3AF` on white is **2.54:1** (needs 4.5) and is used for "Chưa phân loại". Input borders `--border-strong` are **1.48:1** in light and **1.77:1** in dark (needs 3:1 for a control boundary). The `--invalid` border is **2.77:1**. The cost bar `#94A3B8` on white is **2.56:1**. | `pages.css:214` (`ProductsPage.jsx:157,179`), `tokens.css:12,48,44` (light), `tokens.css:89` (dark) | Make `.faint` use `--text-2`, or a new `--text-3` of about `#64748B` (4.8:1). Add a `--field-border` token: around `#94A3B8` in light and `#475569` in dark. Set `--invalid` to `#DC2626`. Set `--cost` to `#64748B` in light. |
| A6 | Medium | **Touch targets under 44px** (skill: 44×44 minimum, High severity on mobile): chip remove `×` 22px, filter-chip `×` 24px, `.rs-help` 32px, `.btn-sm`/`.link-btn` 32px, `.seg-small` 30px. | `components.css:19,120,129,205`, `pages.css:36,622` | Inside `@media (pointer: coarse)`, raise these to 44px. Increasing padding or adding a pseudo-element hit area keeps the visual size the same. |
| A7 | Medium | **No skip link.** The topbar (categories, search, theme, add, account) plus 7 sidebar links add up to about 12 tab stops before page content. | `Layout.jsx` | Add a "Bỏ qua đến nội dung chính" link as the first focusable element, targeting `<main id="main" tabIndex={-1}>`. |
| A8 | Low | **Text glyphs used as icons** (breaks the skill's "SVG only" rule): `×` in chips and filter chips, `✓ ! i` in toasts, `▲ ▼` in KPI deltas, `→` in "Xem tất cả →". | `ChipInput.jsx:37`, `CatalogPage.jsx:192,197`, `ProductsPage.jsx:134`, `Toast.jsx:22`, `DashboardPage.jsx:49,56,150` | Switch to `Icon` (`close`, `check`, `alert`, `trendUp`/`trendDown`, `chevronRight`) with `aria-hidden`, and keep the text for screen readers. |

### B. Navigation & information architecture

| # | Sev | Finding | Where | Fix |
|---|---|---|---|---|
| B1 | High | **Unsaved edits are lost silently.** The content editor tracks `dirty` but nothing stops the user from switching product tabs, choosing another version, following a sidebar link or closing the browser tab. `BrowserRouter` cannot use `useBlocker`. | `ContentTab.jsx:68-70, 285`, `main.jsx:14` | Move to `createBrowserRouter` + `RouterProvider` (React Router 6.28 supports this, and the route tree in `App.jsx` maps across directly). Add `useBlocker(dirty)` with a `ConfirmDialog` and a `beforeunload` listener. Ask for confirmation before switching versions while dirty. Apply the same guard to `ProductForm` and `SupplierForm` drawers. |
| B2 | High | **Mobile navigation (≤760px).** The sidebar becomes a horizontally scrolling strip of 7 links with no sign that it overflows. The "Công cụ AI" group label is hidden, so the three tool links lose their context. The topbar stops being sticky. Together these push content far down the screen. | `pages.css:156-178, 370-379` | Use a compact sticky top bar (logo, search icon, menu button) that opens the existing sidebar as an off-canvas drawer, reusing the A1 Modal focus handling. An alternative is a bottom tab bar with 4 items (Trang chủ, Kho, Sản phẩm, Thêm) plus a "Thêm…" sheet. |
| B3 | Medium | **The category mega-menu is mostly empty.** 13 of 14 groups only show "Chưa có sản phẩm trong ngành hàng này". It is the first control in the seller topbar on every page and opens on hover. | `CategoryMenu.jsx:19-34, 90` | Show only groups that have products. Today that means one group, so flatten it into a simple "Danh mục" dropdown listing the 5 jewelry categories with counts. Add groups back when real data exists. Open on click, not hover; hover menus misfire on touch and trackpads. |
| B4 | Medium | **Competing primary buttons.** The topbar has an orange "Thêm sản phẩm" primary on every page, next to the orange search button and the orange active nav item. The Products header repeats "Thêm sản phẩm", and the Catalog hero adds "Tự thêm sản phẩm". There are often 2–3 orange primaries on screen at once. | `Topbar.jsx:40-42`, `ProductsPage.jsx:110-113`, `CatalogPage.jsx:83-84`, `pages.css:18` | Allow one primary per view. In the topbar, make it a secondary or icon button (or remove it and keep the page-level button). Make the search submit a neutral icon button rather than a solid accent. |
| B5 | Medium | **The product progress stepper is display-only.** It shows "Next: Nguồn hàng" but does not link anywhere, even though each step maps to a tab. | `ProgressSteps.jsx:38-49`, `ProductDetailPage.jsx:99-101` | Make each step a link to its tab (`sources`, `research`, `content`, `content?…ready`, `finance`). Show the next step as a small CTA: "Tiếp theo: Gắn nguồn hàng →". |
| B6 | Medium | **Product detail header is too dense.** One card holds 7 stat cells, a 5-step stepper and actions, and the tabs scroll away with the page. | `ProductDetailPage.jsx:79-109`, `pages.css:92-99` | Keep 4 key stats (Giá bán, Giá vốn, Chênh lệch, Điểm AI) and move Hạng, Bản sẵn sàng and Lợi nhuận into their tabs. Make the tab bar `position: sticky` under the topbar. Move "Xóa" into an overflow "…" menu, away from "Sửa". |
| B7 | Low | **Search scope is implicit.** The topbar search targets Products, Suppliers or Catalog depending on the current page; only the placeholder shows which. On the dashboard it searches Products. There is no clear button and no keyboard shortcut. | `Topbar.jsx:21-35` | Show the scope as a prefix chip ("Trong: Sản phẩm ▾") that the user can change. Add a clear (×) button and a `/` shortcut to focus the search. |

### C. Page-level UX

| # | Sev | Finding | Where | Fix |
|---|---|---|---|---|
| C1 | Medium | **The Catalog hero is a marketing landing block inside a signed-in tool.** A hero of about 350px, then 7 category tiles, then the Top 5 pushes "Tất cả sản phẩm" roughly two screens down for a returning user. This is the skill's "ornate design" anti-pattern for dashboards. | `CatalogPage.jsx:74-106, 165-183`, `pages.css:560-606` | Reduce the hero to a single slim banner (slogan, stats and one CTA, about 120px), or show the full hero only when `products.length === 0` (first-time users). Keep category tiles (Marketplace pattern) and make them a horizontal scroll row on mobile. |
| C2 | Medium | **Product cards carry too much.** Each grid card has thumbnail, category, content badge, name, CJ badge, price, cost and source count, score bar, and a 4-step progress bar: about 9 elements. Comparing many products in grid view is slow. | `ProductsPage.jsx:153-168` | Trim the card to: thumbnail, name, price/cost, score, and progress (x/4 plus "Next"). Move the content badge and CJ badge into a meta line. Default to table view once there are more than ~12 products, and remember the user's choice (already stored). |
| C3 | Low | **Dashboard comparison bars.** The inline revenue/cost bars have no scale, and the cost bar fails contrast (A5). The "Tóm tắt" aside only repeats counts that are already shown in the segmented filter. | `DashboardPage.jsx:181-230` | After the A5 colour fix, add a short "bar = share of the largest value" note to the legend. Replace the Tóm tắt aside with useful totals (sum of profit for active products, best and worst product), or remove it and give the table the full width. |
| C4 | Low | **Wide screens.** `.page` has `max-width: 1440px; margin: 0`, so on monitors wider than about 1750px all content sits against the sidebar with an empty gutter on the right. | `pages.css:26` | Use `margin-inline: auto` (or keep left alignment but raise the max-width for data tables). |
| C5 | Low | **Auth pages on mobile.** The dark aside (brand and h2) stays above the form, which pushes the form down on small phones. | `pages.css:166-169` | Below 560px, hide the aside h2 or shrink the aside to a brand bar. |

### D. Design system, consistency & performance

| # | Sev | Finding | Where | Fix |
|---|---|---|---|---|
| D1 | Medium | **Layered CSS patches.** `pages.css` re-declares earlier rules in later "PA1/V2.5" sections: `.tint-*` (also in `components.css:53-59`), `.dot`, `.stat` gap (10→4), `.auth-aside h2` (30→28), `.steps-compact`, `.grid-2/3/cards`, `.cat-price`, `.product-card`. It also has minified one-liners (`pages.css:543, 606, 651`). Every change has to account for the cascade order. | `styles/pages.css` | Consolidate so each component is defined once, delete overridden declarations, and split by area (`shell.css`, `catalog.css`, `product.css`, `dashboard.css`, `auth.css`). Do this in a separate refactor commit and check pixel parity on each page. |
| D2 | Low | **No type, spacing or radius scale.** There are 19 distinct font sizes (11–64px) and 11 radius values (2–20px), and spacing is ad hoc. | all CSS | Add tokens: `--fs-xs 12 / sm 13 / base 14 / md 15 / lg 18 / xl 22 / 2xl 28 / 3xl 34`; `--r-sm 6 / --r 10 / --r-lg 14 / --r-pill 999`; `--sp-1…8` on a 4px base. Migrate gradually while doing D1. |
| D3 | Low | **61 hard-coded hex colours** in `components.css` and `pages.css` (sidebar greys, `#93C5FD`, toast, hero gradient, highlight underlines), plus a palette in `CategoryThumb.jsx:14-15`. Each one needs its own dark-mode patch. | CSS, `CategoryThumb.jsx` | Move them into tokens (`--side-text`, `--side-muted`, `--toast-bg`, `--hero-from/to`, …). |
| D4 | Low | **Inconsistent motion.** Hover lift is −2px in some places and −3px in others. Durations mix `.15s` and `var(--dur)`. Image zoom is 1.04. | `components.css:42`, `pages.css:85-86, 285-286, 447-451` | Use one `--lift: -2px` and `var(--dur)` everywhere. |
| D5 | Medium | **Single 339 kB JS bundle (106 kB gzip), no code splitting.** The login page downloads every admin page and all five product tabs. | `App.jsx:3-21` (build output) | Use `React.lazy` + `Suspense` per route group (auth, seller, admin, legal) and per product tab, with a skeleton fallback. Expect a 40–60% smaller first load on the login page. |
| D6 | Low | **Fonts.** Five weights (400–800) of Be Vietnam Pro are loaded. | `index.html:10` | Load 400/500/600/700 and use 700 where 800 is used (or keep 800 and drop 500). Saves one font file. |

---

## 3. Optimization plan

Phases are ordered by impact relative to effort. Each phase can ship on its own.
Sizes: **S** is under half a day, **M** is 1–2 days, **L** is 3 days or more.

### Phase 1: Accessibility foundations in shared components (fixes many screens at once)
| Task | Findings | Size |
|---|---|---|
| Modal: focus trap, focus restore, scroll lock, `aria-labelledby`, block closing while busy | A1 | S |
| Field: auto `aria-invalid` / `aria-describedby` / `aria-required`; apply the same wiring in `ChipInput` | A2 | S |
| Replace `menu`/`tab` roles with disclosure and `nav` + `aria-current` patterns | A3 | S |
| Toast: separate live regions, dismiss button, hover pause, longer-lived errors, SVG icons | A4, A8 | S |
| Contrast token fixes (`--text-3`, `--field-border`, `--invalid`, `--cost`) | A5 | S |
| Skip link + `<main id>` | A7 | S |
| `pointer: coarse` touch-target sizes; replace glyphs with `Icon` | A6, A8 | S |

**Status (2026-11-14):** implemented and building cleanly: A1 (Modal), A2 (Field), A3 (menus → disclosure, tabs → `nav` + `aria-current`), A4 (Toast), A5 (contrast tokens `--field-border`, `--text-3`, `--invalid`, `--cost`), A6 (coarse-pointer targets), A7 (skip link), and the `×` and toast glyphs from A8. Not yet done from A8: `▲ ▼` in KPI deltas and `→` in link text. Not yet verified in a browser or with axe.

**Exit check:** keyboard-only walkthrough of login → add product → content edit → confirm delete. Lighthouse/axe with 0 serious violations on Login, Dashboard, Products, Product detail and Catalog, in both themes.

### Phase 2: Navigation & data safety
| Task | Findings | Size |
|---|---|---|
| Move to `createBrowserRouter`; add an unsaved-changes guard (`useBlocker` + `beforeunload`) to the content editor and drawer forms | B1 | M |
| Mobile shell: sticky compact topbar + off-canvas sidebar drawer | B2 | M |
| Simplify the category menu to real categories only, open on click | B3 | S |
| One primary action per view (topbar add → secondary/icon; neutral search button) | B4 | S |
| Clickable stepper with "Next step" CTA; sticky product tabs; trim header stats; move Delete into an overflow menu | B5, B6 | M |

**Exit check:** at 375px, every destination can be reached in 2 taps and nothing scrolls horizontally. Editing content and then clicking a sidebar link shows the confirm dialog.

**Status Phase 2 (2026-11-14):** implemented and building cleanly.
- **B1:** `main.jsx` now uses `createBrowserRouter` (one `*` root route wrapping `App`). New `useUnsavedGuard` hook and `UnsavedDialog` guard the content editor against sidebar links, Back, tab and version switches, and page reloads. Drawer forms (`ProductForm`, `SupplierForm`, `RuleForm`) ask "Bỏ thay đổi chưa lưu?" before Esc, overlay click, ✕ or Hủy discards edits.
- **B2:** below 760px the sidebar is an off-canvas drawer (☰ in the topbar, scrim, Esc, focus return, background `inert`). The topbar stays sticky and compact, and search collapses into an icon.
- **B3:** the category mega-menu became a click-to-open dropdown listing only the real catalog categories with counts.
- **B4:** one primary per view. The topbar "Thêm sản phẩm" is secondary and hidden on `/products`. The search button is neutral and the accent shows on focus only.
- **B5, B6:** each progress step links to its tab, with a "Tiếp theo: …" button. The header keeps 4 stats, Delete moved into a "…" menu, and the tab bar is sticky.
- **B7 (partial):** `/` focuses search and a clear button was added. The scope chip is not done.
- Cost: the data router adds about 46 kB (about 15 kB gzip) to the single bundle; Phase 4 code splitting should offset it.
- Not yet verified in a browser or with a screen reader.

### Phase 3: Page-level polish
| Task | Findings | Size |
|---|---|---|
| Catalog: slim hero (full hero only for first-time users), horizontally scrolling tiles on mobile | C1 | S |
| Products: leaner card, default to table above about 12 items | C2 | S |
| Dashboard: legend scale note, more useful summary aside or full-width table | C3 | S |
| Search scope chip, clear button, `/` shortcut | B7 | S |
| Wide-screen centring; compact auth aside on phones | C4, C5 | S |

**Status Phase 3 (2026-11-14):** implemented and building cleanly.
- **C1:** Kho sản phẩm shows the full hero only when the seller has no products yet; everyone else gets a one-row banner (title, stats, one button). On phones the category tiles are a horizontal scroll row.
- **C2:** the product card now has a thumbnail + 2-line name + category/"Từ kho" meta line, price/cost, score and progress. The separate content badge was dropped because the progress steps already show it. With more than 12 products and no saved preference, the list opens in table view.
- **C3:** the dashboard legend explains the bars. "Tóm tắt" now shows total profit of products with activity, the best product and the lowest-profit or biggest-loss product.
- **B7:** the search box has a scope selector (Sản phẩm / Kho sản phẩm / Nhà cung cấp) that defaults to the current page. This completes B7.
- **C4, C5:** page content is centred on wide screens, and the login aside is a brand bar on phones narrower than 560px.
- Not yet verified in a browser. The 12-product table threshold and the banner copy are my choices and easy to change.

### Phase 4: Design-system cleanup & performance
| Task | Findings | Size |
|---|---|---|
| Add type, spacing and radius scale tokens; move hex colours into tokens | D2, D3 | M |
| Consolidate `pages.css` into per-area files with no duplicate rules (separate refactor commit, visual parity check) | D1, D4 | L |
| Route- and tab-level `React.lazy` code splitting | D5 | S |
| Trim font weights | D6 | S |
| Optional: run the skill with `--design-system --persist -p "Dropship Assistant"` to generate `design-system/MASTER.md`, then edit it to record the decisions above (orange/blue identity, Be Vietnam Pro, scales) so future pages follow one source | all | S |

### Phase 5: Verification (each phase)
The skill's pre-delivery checklist, run on a live build with the backend:
- [ ] Widths 375 / 768 / 1024 / 1440, with no horizontal scroll on mobile
- [ ] Light and dark themes: text ≥ 4.5:1, control borders ≥ 3:1
- [ ] Keyboard only: visible focus everywhere, no focus escaping dialogs, Esc closes popovers
- [ ] `prefers-reduced-motion` honoured (already global in `tokens.css:138`; recheck any new animations)
- [ ] Screen reader smoke test (NVDA + Chrome): form errors announced, toasts announced, nav landmarks named
- [ ] Bundle: login-route JS under 100 kB gzip after D5 (measured: about 80 kB)

**Status Phase 4 (2026-11-14):** implemented and building cleanly, except where noted.
- **D5:** every page, the layout shell and each product tab is its own chunk, plus a cached `vendor` chunk (React, React DOM, router). Entry JS went from 391 kB (123 kB gzip) to about 19 kB + 209 kB vendor; the login route loads about 240 kB raw / 80 kB gzip, and most of that is React itself. The original "under 150 kB uncompressed" target was not realistic; the criterion is now "login route under 100 kB gzip".
- **D6:** weight 800 was folded into 700 (12 declarations), which drops one font file. Weight 500 was kept (5 uses).
- **D1:** `pages.css` was split into `shell.css`, `auth.css`, `dashboard.css`, `products.css`, `catalog.css`. 24 overridden declarations were removed (for example the duplicate `.dot`, `.tint-*`, `.grid-*`, `.auth-aside` rules). Checked with a script: effective value of every property per selector and media query is identical before and after (884 selectors, 0 differences), and all 46 rule pairs whose order changed were reviewed (all harmless: ID selectors, identical `aspect-ratio: 1`, or containers that cannot nest). This does not replace looking at the pages.
- **D2:** font-size and radius scale tokens (`--fs-*`, `--radius-*`) replaced every exact match. Left as raw numbers because they are off the scale: font sizes 17 (5), 22 (3), 26 (4), 30, 32, 36, 56 and 64 px, and radii 2, 3, 8 (10 uses), 9 and 20 px. Snapping them changes the look, so they need a design decision. The spacing scale (`--sp-*`) was not added: nothing uses it yet.
- **D3:** the constant on-dark colours (sidebar, hero, login panel, toast, status colours, overlay) are now tokens; the dark-mode toast override became `--toast-bg`. About 30 one-off values remain (the `rgb(255 255 255 / x)` overlays on dark surfaces, a few single-use colours, and the category palette in `CategoryThumb.jsx`).
- **D4:** hover lift is `--lift` (−2px) everywhere (the catalog card used −3px), and transitions that used `.15s` now use `--dur` (180 ms). These are the only intentional visual differences.
- Not yet verified in a browser.

---

## 4. Suggested order if time is limited

1. **A1, A2, A5, B1**: they prevent data loss and the most serious accessibility failures, and are mostly small changes in shared components.
2. **B2, B4, B3**: biggest visible improvement to mobile and everyday navigation.
3. **C1, C2, B5**: gets users into the product workflow faster.
4. **D5**, then D1–D3 as ongoing cleanup.
