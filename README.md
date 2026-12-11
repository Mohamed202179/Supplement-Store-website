# Supplements Storefront (shared template for Daily Dose and B-fit)

Customer-facing store. Separate Next.js app, does not touch the POS code. Put this folder at the repo root as `storefront/` (own package.json).

Run: `npm install && npm run dev` (port 3100). Brand: `NEXT_PUBLIC_BRAND=daily_dose|bfit` (build time, same keys as POS lib/brand.ts; unknown key fails the build).

- Arabic first (RTL) at /ar, English at /en.
- Pages: home, collections (+filters/sort in URL), product, search (+live suggestions), cart, checkout (stops at payment), about, contact, stores, FAQ, shipping.
- Data: `lib/data/index.ts` picks the adapter. Default = mock. `supabaseAdapter.ts` is a documented stub (needs a public read-only view that hides cost columns, to be approved first).
- Theme: `lib/brand.ts` (palette, texts, contact, stores). Everything uses --brand-* CSS variables.
- Images: every photo gets two WebP copies next to the original, same name: `<name>-w1200.webp` for the product
  page and `<name>-w600.webp` for cards. `variantSrc()` in `lib/images.ts` derives the copy name from the stored
  URL, so the database keeps the original and no migration is needed; a missing copy falls back to the original.
  The admin upload writes all three. Existing photos are backfilled once with `scripts/reencode-images.mjs`
  (`--dry-run`, idempotent, `--undo` removes the copies and leaves the originals).
  Cache headers for the storage buckets: `sql/23_image_cache.sql`.
- Payment: not enabled. Checkout form data stays in the browser only.

## Deploy (Vercel)
Brand identity (name, logo, colours, texts, contact, branches): the defaults for each brand live in
`brands/<slug>.ts`; the owner changes them from the admin screens (`/ar/admin`) and the saved values win,
read from that brand's own schema. Code only ever reads identity through `lib/brand.ts` and `lib/site.ts`,
so a new brand needs no code edit beyond its file and its `brands/index.ts` entry.

Env vars (Project Settings, Environment Variables): STORE_DATA=supabase, NEXT_PUBLIC_BRAND=daily_dose, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable key). The catalog is read from the brand's read-only views (storefront_catalog, storefront_categories). One Vercel project per brand; add a brand = a file in brands/ plus its entry in brands/index.ts.
