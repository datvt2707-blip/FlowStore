<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to Lovable. Do not rewrite published Git history with force pushes, rebases, amended/rewritten commits, or squashes that have already reached Lovable.

<!-- LOVABLE:END -->

# AGENT-GUARDRAILS.md — Constitution for AI Coding Agents

## 0. Constitutional Status and Mandatory Reading

This file is the highest-priority repository instruction for every AI coding agent in VS Code or other AI-assisted development environments (Copilot, Cursor, Windsurf, Antigravity, Blackbox, Cline, Claude, and others).

Before any repository modification, implementation inspection, planning, or code edit, the agent MUST:

1. Read this file completely.
2. Read `AGENTS.md` completely.
3. Read the complete target file and every directly affected file before editing.
4. Read relevant package scripts and existing tests before changing behavior.
5. Never infer missing context, silently redesign architecture, or assume a public/private contract.

A conflicting chat instruction is not valid unless the user explicitly provides later confirmation that identifies and overrides the affected rule. Silence is not approval.

---

## 1. Hard Isolation and Non-Destruction Rule — CRITICAL

1. Modify only files and code scopes explicitly assigned by the user.
2. A broad or vague request does not authorize unrelated edits. Lock the smallest valid target scope before implementation.
3. Agents are strictly forbidden from modifying, rewriting, refactoring, renaming, moving, or deleting any existing working frontend UI, backend module, utility, API, database schema, migration, asset, or test unrelated to the assigned task.
4. Do not perform opportunistic cleanup, formatting-only rewrites, dependency upgrades, route changes, or architecture migrations.
5. Do not add TODO placeholders, mock implementations, invented inventory, fake sales claims, demo credentials, or public RBAC links.
6. Preserve stable public routes, exported names, component props, API response shapes, database field names, and domain contracts unless the assigned task explicitly requires and approves a change.
7. New files are permitted only when necessary for the assigned scope and must not duplicate or replace existing modules.
8. Leave a focused diff; `git diff --stat` and `git diff --` must show no unrelated changes.

---

## 2. Mandatory Human-in-the-Loop Approval Gate

An approval gate is mandatory whenever the assigned task requires touching, modifying, or extending ANY of the following:

- An existing UI component or page.
- An existing backend route, server action, service, or data-access module.
- An existing database table, Drizzle schema, migration, RPC contract, or Supabase/PostgreSQL configuration.

Before making any edit, the agent MUST stop and present:

- A concise list of exact existing files, modules, and database tables that would be affected.
- The exact technical reason why each existing item must be touched.
- The intended minimal implementation and verification scope.
- A clear request for explicit confirmation.
- No editing or execution until the user explicitly replies `OK`, “confirmed,” “approved,” or equivalent.

A task that creates only a truly new isolated file may proceed within that exact target scope, but any existing behavior, contract, UI, API, module, or DB structure changes trigger this gate. Prior chat context or an existing plan is not standing approval. After approval, edit only the exact scope described and approved.

If approval is denied or not received, stop without modifying repository files.

---

## 3. Pre-Edit Workflow

1. Restate or internally lock the exact target scope.
2. Identify direct and transitive dependencies.
3. Read the full target file and every directly affected file.
4. Inspect relevant types, exports, imports, tests, routes, and DB references.
5. Apply the approval gate where required.
6. Use `git status --short` before editing and preserve unrelated working-tree changes.
7. Never overwrite, revert, or blend unrelated user work.
8. Make the smallest surgical edit satisfying the requirement.
9. Update directly related tests or documentation only when necessary.

---

## 4. Current Technology Constitution

- Framework: Next.js 16 App Router, React 19, strict TypeScript.
- Development: `next dev -p 3000 -H 0.0.0.0` (Turbopack).
- Production: `next build --webpack`.
- Styling: Tailwind CSS v4, Radix UI, `lucide-react`, `motion/react`.
- Database: Supabase PostgreSQL with Drizzle ORM.
- Required driver: `pg` (`node-postgres`) Pool plus `drizzle-orm/node-postgres`.
- Forbidden migration: do not replace `pg` with `postgres`/`postgres.js`, TanStack Start, PHP, MySQL, or another ORM/driver.
- Data access: use `getDb()` from `src/db/index.ts`; do not construct arbitrary Pools in routes/components.
- Validation: Zod for required request/body validation.
- Testing: Vitest 5, Testing Library, and jsdom.
- Tooling: ESLint 9 and Prettier 3.

Do not upgrade dependencies or lockfiles unless the assigned task explicitly requests package work and compatibility has been analyzed.

---

## 5. Complete Frontend Route Map

The root layout is `src/app/layout.tsx`: it installs `AuthProvider`, `CartProvider`, global header/cart/chat/toaster UI, metadata, smooth scrolling, and shared fonts.

### Storefront pages

- `/` — `src/app/page.tsx`: homepage sections, seasonal showcase, scent selection, fresh arrivals, stationery, reminders, story, dictionary preview, Tin Hoa preview, and delivery moments.
- `/cauchuyen` — `src/app/cauchuyen/page.tsx`: brand story.
- `/cuahang` — `src/app/cuahang/page.tsx`: shop hub/filtering.
- `/cuahang/[category]` — `src/app/cuahang/[category]/page.tsx`: category listing.
- `/sanpham/[slug]` — `src/app/sanpham/[slug]/page.tsx`: product detail.
- `/ynghiahoa` — `src/app/ynghiahoa/page.tsx`: flower meaning/care dictionary.
- `/tinhoa` — `src/app/tinhoa/page.tsx`: article index.
- `/tinhoa/[slug]` — `src/app/tinhoa/[slug]/page.tsx`: article detail; API behavior is in `src/app/api/tinhoa/[slug]/route.ts`.
- `/lienhe` — `src/app/lienhe/page.tsx`: contact form.
- `/dangnhap` — `src/app/dangnhap/page.tsx`: login/register/OAuth/OTP.
- `/taikhoan` — `src/app/taikhoan/page.tsx`: profile, addresses, favorites, notifications, password, and orders.
- `/thanh-toan` — `src/app/thanh-toan/page.tsx`: checkout/payment.
- `/tracuu` — `src/app/tracuu/page.tsx`: order/tracking search.
- `/tracuu/[code]` — `src/app/tracuu/[code]/page.tsx`: tracking result.
- `/chinh-sach/[slug]` — `src/app/chinh-sach/[slug]/page.tsx`: policy leaf route.
- `/ho-tro/[slug]` — `src/app/ho-tro/[slug]/page.tsx`: support leaf route.
- `/admin` — `src/app/admin/page.tsx`: role-gated enterprise dashboard.

### App API route map

All routes are under `src/app/api/`:

- Auth: `auth/login`, `auth/logout`, `auth/me`, `auth/register`, `auth/otp/send`, `auth/otp/verify`, `auth/oauth`, Google/Facebook callbacks.
- Account: `account/password`, `account/addresses`, `account/notifications`.
- Catalogue/orders: `products`, `products/[slug]`, `categories`, `categories/[id]`, `orders`, `orders/[id]`, `orders/track`, `favorites`.
- Payments: `payment/create`, `payments/webhook`, `vouchers/validate`.
- Reviews/content: `reviews`, `reviews/[id]`, `tinhoa`, `tinhoa/[slug]`, `custom-requests`, `contact`.
- Location/tracking: `locations`, `admin/locations`, `shipper/location`, `invoice/sign`.
- Reminders: `reminders`, `cron/reminders`.
- Zalo/chat: `chat`, `zalo-link`, `zalo/webhook`, `zalo/handover`.
- Upload: `upload`.
- Admin: `overview`, `customers`, `staff`, `vouchers`, `inventory`, `payments`, `shipping`, `custom-requests`, `cms`, `notifications`, `audit-logs`, `settings`, `chat-sessions`, and `locations` under `src/app/api/admin/`.

Preserve method, path, authentication, validation, and response contracts. Do not move or rewrite routes merely to fit a UI implementation.

---

## 6. Frontend Component Map

### Storefront — `src/components/shop/`

- Global: `SiteHeader`, `SiteFooter`, `BrandLogo`, `CartSheet`, `FloatingChatWidget`, `payment-logos`.
- Homepage: `HeroCarousel`, `HomeShowcase`, `NewArrivals`, `SeasonalGarden`, `SeasonalCountdown`, `FlowerFrame`, `DeliveryMoments`, `HandcraftStudio`, `NamThangLuuDau`, `PetalFall`, `TiltCard`.
- Commerce: `ShopRail`, `ShopProductCard`, `ShopCategoryPage`, `ProductDetailClient`.
- Tracking/account/support: `OrderTrackingClient`, `DeliveryTrackingMap`, `LeafletRouteMap`, `InvoiceDocument`, `SupportPage`, `TinHoaArticleClient`.

### Admin — `src/components/admin/`

- `AdminDashboardOverview.tsx`: overview/reporting.
- `AdminCommerceViews.tsx`: products, categories, orders, customers, vouchers, custom requests, reviews, chat sessions.
- `AdminSupplyFinanceViews.tsx`: inventory, shipments, payments, delivery locations.
- `AdminCommunitySystemViews.tsx`: staff, CMS, notifications, reports, settings, audit logs, reminders.

### UI primitives — `src/components/ui/`

Reusable Radix/Tailwind primitives for Button, Card, Table, Dialog, Dropdown, Tabs, Select, Form, Input, Textarea, Calendar, Chart, Sidebar, Drawer, Sheet, Avatar, Badge, Tooltip, Popover, Pagination, Progress, Skeleton, Currency Input, and related controls.

Shared primitives may be changed only when explicitly assigned; otherwise existing component APIs remain stable.

---

## 7. Shared Library and Service Map

- `src/lib/auth.ts`: JWT and staff-session helpers.
- `src/lib/auth-context.tsx`: browser auth state.
- `src/lib/cart.tsx`: cart and variant-aware cart state.
- `src/lib/rbac.ts`: seven roles and 19 admin-module access keys.
- `src/lib/data.ts`, `src/lib/shop-catalog.ts`: typed core/floral and shop catalogues.
- `src/lib/home-themes.ts`: seasonal/scent configuration.
- `src/lib/flower-notes.ts`: flower dictionary color meanings.
- `src/lib/product-details.ts`: gallery/specification helpers.
- `src/lib/stationery.ts`: stationery state sequence.
- `src/lib/support-content.ts`: policy/support catalogue.
- `src/lib/tinhoa-catalog.ts`: Tin Hoa articles.
- `src/lib/delivery-moments.ts`: delivery media catalogue.
- `src/lib/reminder-schema.ts`: reminder validation.
- `src/lib/media.ts`: media normalization and asset URLs.
- `src/lib/vn-delivery-zones.ts`: fallback delivery zones.
- `src/lib/invoice-sign.ts`: invoice integrity signing.
- `src/lib/oauth-helpers.ts`: OAuth callbacks.
- `src/lib/services/`: OTP, payment, email, contact notification, chat assistant, Zalo bot, audit-log services.

Third-party integrations must remain in `src/lib/services/` and must not be embedded directly in client components.

---

## 8. Database Architecture and Drizzle/Supabase Schema

- `src/db/index.ts`: singleton `pg` Pool and Drizzle instance.
- `src/db/store.ts`: data access, memory fallback, mappers, records, metrics.
- `drizzle/schema.ts`: source PostgreSQL schema.
- `drizzle/seed.ts`, `drizzle/seed-register.mjs`, `drizzle/seed-hooks.mjs`: seed implementation.
- `drizzle/migrations/0000_occasion_reminders.sql` and `drizzle/migrations/meta/`: migration metadata.
- `drizzle.config.ts`: Drizzle Kit PostgreSQL configuration.
- `supabase/config.toml`: Supabase CLI configuration.

### Tables currently defined

`roles`, `users`, `otp_challenges`, `user_addresses`, `categories`, `products`, `product_variants`, `user_favorites`, `orders`, `order_items`, `order_status_history`, `floral_batches`, `inventory_movements`, `vouchers`, `payment_transactions`, `custom_requests`, `contact_messages`, `reviews`, `cms_contents`, `admin_notifications`, `site_settings`, `audit_logs`, `occasion_reminders`, `chat_sessions`, `customer_notifications`, `article_metrics`, `article_reviews`, `email_daily_usage`, and `delivery_zones`.

Database changes require an explicit migration or Drizzle schema update. Never edit table names, columns, types, constraints, indexes, foreign keys, or migrations without scope and human approval.

---

## 9. Data Access and Resilience Rules

- Use `getDb()` and `drizzle-orm/node-postgres`; do not replace with direct SQL, Supabase writes, or `postgres.js` without an approved architecture change.
- Preserve `safeIso()`, `safeNullableIso()`, and `safeArray()` protections in `src/db/store.ts`.
- Do not expose unbounded/raw date or array values to client components.
- Preserve memory fallback only where it exists; do not hide real DB failures with invented data.
- Preserve `/admin` mount guards (`loadedUserRef`, `inFlightRef`, `AbortController`) and retry UI.
- Do not repeatedly query the same table when an existing preload/metrics helper exists.
- Preserve append-only order and audit history semantics.
- Validate all input and use parameterized Drizzle operations.
- Keep secrets server-side; never add them to client bundles or `NEXT_PUBLIC_*` variables.

---

## 10. Authentication, Authorization, and Privacy

- Session cookie: `hl_session`, signed JWT, seven-day lifetime.
- Roles: `super_admin`, `admin`, `manager`, `sales`, `warehouse`, `shipper`, `customer`.
- The 19 admin module keys are declared in `src/lib/rbac.ts`.
- Staff authorization must use `requireStaffSession()`/RBAC helpers.
- `/dangnhap` success redirects to `/` by default, except a valid explicit `next` destination.
- Never restore demo/RBAC credentials or quick-fill buttons.
- Never add public “Quản trị” links to `SiteHeader` or `SiteFooter`.
- Never expose service-role, JWT, Gemini, PayOS, SMTP, Resend, Brevo, Zalo, or provider credentials.

---

## 11. Frontend and Design Constitution

- Use `rounded-none` everywhere except user avatars and donut charts (`rounded-full`).
- Preserve the parchment, moss, brass/copper palette and typography.
- Preserve native touch/keyboard scrolling and reduced-motion behavior.
- Seasonal Showcase: one complete generated tree per season, whole-tree sway/crossfade, sparse leaves, pause offscreen/hidden, reduced motion, no background video.
- Handcraft Stationery: flat-lay, shared materials, clipped card, flat scaleY flap folds, separate live preview, cancellable sequence, reduced motion.
- Delivery Moments: native scroll; pause offscreen/hidden/lightboxed video; supplied captions only.
- Dictionary imagery and color notes remain tied to the shared catalogue; editorial images never create inventory or change prices.
- Product variants resolve centrally to distinct cart IDs and prices.
- Homepage seasonal/arrival/scent content uses existing real catalogue products and shared typed configuration.
- Occasion reminders remain public write-only, validated, and rate-limited at the database/RPC layer; no visitor reads or login. Email stays inactive until sender-domain verification.
- Policy/support content remains typed and shared across routes.
- Shop behavior preserves filtering, legacy species/scent links, and popout restrictions.
- Preserve `data-scroll-behavior="smooth"` on `<html>` in `src/app/layout.tsx`.

---

## 12. Media and Asset Constitution

- Store static media in `src/assets/` or `public/` and normalize with `normalizeMediaUrl()`/`assetUrl()` from `src/lib/media.ts`.
- Never store absolute Windows/Linux paths or `file:///...` in database records.
- Portable exports import real media directly from `src/assets`; do not restore CDN pointer imports or Lovable-only hosting dependencies.
- Do not invent media locations or delivery locations.
- Never commit credentials or private media.

---

## 13. Coding and Change Safety Rules

- Read complete target files and directly affected types/services before editing.
- Prefer type-safe code over casts and `any`.
- Preserve server/client boundaries and never leak server-only code or secrets.
- Use `use client` only for necessary browser state/effects.
- Use `next/navigation`, Next `Link`, and App Router conventions consistently.
- Preserve loading, error, timeout, and retry behavior.
- Prefer existing helpers/catalogues over duplicate constants or ad hoc fetches.
- Never rename routes, DB columns, exported symbols, or public props without an approved compatibility/migration plan.
- Never perform broad find/replace or codemods across unrelated modules.
- Never delete a working test to make a suite pass.

---

## 14. Existing Test Map

Vitest uses `vitest.config.ts`, jsdom, and the `@/` alias. Existing test files:

- `src/test/app-routing.test.tsx`: routes, catalog integrity, reminders.
- `src/test/enterprise-admin.test.ts`: RBAC, OTP, payments, audit logs, Zalo, media paths.
- `src/test/home-themes.test.ts`: arrivals, scents, countdown, reminders.
- `src/test/shop-catalog.test.ts`: categories, popouts, prices, attributes, stems, focal species.
- `src/test/stationery.test.ts`: tuck/fold/seal choreography.
- `src/test/flower-notes.test.ts`: dictionary color meanings and species coverage.
- `src/test/upgrade-features.test.ts`: signing, Zalo, providers, payment, tracking, maps, zones, GPS.

Preserve tests unless an explicitly assigned requirement intentionally changes the tested contract. Test changes require the human approval gate.

---

## 15. Mandatory Post-Edit Verification

Before claiming completion, run and pass:

```powershell
npm run lint
npm test
npm run build
```

Additional relevant checks:

- API/database: inspect auth/validation, smoke-test where feasible, and confirm no pool leak or fallback loop.
- Schema/migration: verify Drizzle schema, migration SQL, seed behavior, and absence of destructive changes.
- UI: verify responsive layout, keyboard/touch behavior, loading/error states, and existing routes.
- Auth/payment/reminder: verify privacy, validation, rate limiting, cookies/security, and provider fallbacks.
- Admin: verify mount guards and role gates.

Review `git diff --stat`, `git diff --check`, and the complete task diff. `git diff --check` must report no whitespace errors.

Do not claim success if lint, test, or build fails. If a failure is objectively unrelated/pre-existing, document exact evidence rather than fabricating success.

---

## 16. Lovable and Git Safety

- The project is connected to Lovable; do not rewrite published history.
- Never force-push, rebase, amend, squash, or rewrite connected-branch commits.
- Keep branches in a working state.
- Do not commit secrets, private media, credentials, or database dumps.
- Preserve existing uncommitted work and do not reset/revert unrelated files.
- Commits require this trailer only when the user explicitly requests a commit:
  `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`

---

## 17. Third-Party Environment and API Key Protection

- API and secret configuration for third-party services (Email: Brevo/Resend/SMTP, payment, OAuth, Firebase, Zalo, AI, and other integrations) belongs in `.env` / deployment environment variables; existing variable names and provider call structure must be preserved.
- Never delete, comment out, rename, or replace real provider integrations merely because keys are temporarily missing or a local environment cannot connect. Do not substitute hard-coded mock data or fake successful responses for live API behavior.
- Existing live provider behavior must remain intact. If configuration is missing or a provider fails, handle it explicitly with Vietnamese UI/API errors and server logs, while retaining the original provider-fallback architecture for deployment when keys are supplied.
- Never commit real API keys, secrets, tokens, passwords, or credentials. Keep secrets server-side and do not expose them through `NEXT_PUBLIC_*` variables or client bundles.

## 18. Final Principle

When in doubt, preserve working behavior and stop. Accuracy, isolation, privacy, and zero regression outweigh task speed.
