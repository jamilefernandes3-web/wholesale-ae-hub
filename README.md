# Wholesale AE Hub

A private CRM for managing wholesale studio accounts, prospects and territory.

**Phase 1:** account database, Excel/CSV import, territory map, account profiles
with activity timeline, prospect management with convert-to-account.

## Stack

- **Frontend:** React + Vite, Leaflet map (OpenStreetMap / CARTO tiles). Hosted on GitHub Pages.
- **Backend:** Supabase (Postgres + Auth). Every table has Row Level Security so
  each login only ever sees its own rows. Sign-ups are limited to an email allowlist.
- **Geocoding:** Supabase Edge Function `geocode` calls the US Census Bureau
  geocoder, then OpenStreetMap Nominatim. Unmatched addresses are flagged; no
  coordinates are ever guessed.

## Layout

```
src/
  lib/          constants (statuses, colors, fields), import parsing/planning, normalisation
  data/         api.js picks a backend; supabaseBackend.js (production), memoryBackend.js (tests/demo); store.jsx shared state + geocode queue
  components/   forms, panels (activity, notes, contacts, location), map helpers
  pages/        Dashboard, MapPage, Accounts, AccountProfile, Prospects, ProspectProfile, ImportPage, Settings
supabase/
  migrations/   001_schema.sql (tables, RLS, import + convert functions), 002_private_signups.sql
  functions/    geocode/
tests/
  unit/         importer + normalisation (vitest)
  e2e/          Phase 1 acceptance tests (Playwright, against the in-browser test backend)
```

## Data model

`accounts` (account number is unique per user, case-insensitive), `prospects`,
`contacts`, `activities`, `import_batches`. Converting a prospect copies its
details into a new account and re-links its activities and contacts.

Import rules (`import_accounts` in SQL and `buildPlan` in `src/lib/importer.js`):
accounts are matched by account number; blank cells never overwrite stored values;
the account number is never changed; repeated numbers in a file are merged and
reported; rows without an account number are skipped and reported.

## Extending (Phase 2)

- Order history: add an `orders` table keyed to `accounts.id`, matched on import by
  account number. `IMPORT_TYPES` in `src/lib/constants.js` already reserves the
  `orders` import type and `import_batches.kind` allows `'orders'`.
- The account profile has an "Order history" tab ready for it.

## Development

```
npm install
npm run dev:demo   # runs with the in-browser test backend, no Supabase needed
npm test           # unit tests
npm run test:e2e   # end-to-end Phase 1 tests (needs Chrome)
```

Supabase URL and publishable key live in `src/config.js`.
