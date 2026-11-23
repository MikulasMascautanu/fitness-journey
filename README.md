# Fitness Journey

A desktop-first fitness journal with Body, Nutrition, and Portions routes, responsive phone input, Google accounts, and offline entry. Built with React, TypeScript, Vite, Supabase, IndexedDB, and lightweight SVG charts.

## Run locally

Requires Node.js 22.12+ (tested on Node.js 24).

```sh
npm ci
npm run dev
```

Open the printed local URL. **Explore the demo** works without a backend. It contains sample entries and persists changes in this browser; it does not create an account or sync to the cloud. Leave the demo to return to sign-in. Clearing this site's browser storage resets the demo and also removes any locally cached real-account records and unsynced changes.

## Configure real accounts

1. Create a [Supabase project](https://supabase.com/dashboard). In its SQL editor, run [`supabase/migrations/202610130001_fit_log.sql`](supabase/migrations/202610130001_fit_log.sql). This creates profiles, body entries, and food days, with ownership policies and one entry per account/date. Then run [`supabase/migrations/202610150001_precise_macro_targets.sql`](supabase/migrations/202610150001_precise_macro_targets.sql), [`supabase/migrations/202610150002_cycle_entries.sql`](supabase/migrations/202610150002_cycle_entries.sql), [`supabase/migrations/202610220001_durnin_womersley_skinfolds.sql`](supabase/migrations/202610220001_durnin_womersley_skinfolds.sql), and [`supabase/migrations/202610220002_remove_three_site_skinfolds.sql`](supabase/migrations/202610220002_remove_three_site_skinfolds.sql) in order. For an existing installation, run only migrations that have not yet been applied. Alternatively apply all pending migrations through the Supabase CLI. Apply both skinfold migrations before deploying this app version. The cleanup migration deletes obsolete caliper readings and estimates while retaining weight and circumference history, and rejects future three-site estimates.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key (a legacy anon key also works). Both are public browser configuration; access control is enforced by database row-level security. **Never put a service-role key or an OAuth client secret in a `VITE_` variable.**
3. Follow [Supabase's Google provider setup](https://supabase.com/docs/guides/auth/social-login/auth-google). Create a Google web OAuth client. Add the Supabase callback URL shown in its Authentication → Sign In / Providers → Google settings to Google's authorized redirect URIs. Store the Google client ID and secret in Supabase's Google provider configuration and enable the provider.
4. In Supabase Authentication → URL Configuration, set the production Site URL when available. Allow `http://localhost:5173`, `http://127.0.0.1:5173`, and the exact production origin as redirect URLs. Add `http://127.0.0.1:4173` only if you need to verify real sign-in in the production preview.
5. Restart Vite after changing environment variables. Choose **Continue with Google**, then enter sex, birthdate, and height. A real account starts with no tracking entries. Log a weight to enable calorie targets.

Apply [`supabase/migrations/202611010001_portion_settings.sql`](supabase/migrations/202611010001_portion_settings.sql) before deploying the Portions tab. It adds a directory of user-chosen names and raw ingredient weights that registered users can read, with inserts and updates restricted to the row's owner. Profiles and health records remain private.

For a linked hosted project, explicitly target it with `--remote`. Preview the pending migrations, then apply them:

```sh
npm exec --yes -- supabase db push --remote --dry-run
npm exec --yes -- supabase db push --remote
```

The dry run does not apply migrations. Current Supabase CLI versions default database commands to the local stack; a connection-refused error at `127.0.0.1:54322` means that local stack is not running. `--remote` uses the linked hosted project.

No Supabase project or Google OAuth credentials are included in the repository. Real Google sign-in and database policy verification require the above setup.

## Build and check

```sh
npm test                 # calculation and persistence tests
npm run build            # TypeScript and production build, including PWA
npm run preview          # serve the production build locally
npx playwright install chromium   # once, if Chromium isn't already available
npm run test:e2e          # browser tests against the production build
```

Browser tests cover desktop and phone layouts, both themes, Body logging and overwrite, male/female skinfold tables, backdated age selection, interpolation, nutrition settings/logging, reload persistence, sign-out, offline navigation/entry and reference tables, concurrent saves from two tabs, and manifest assets. Run `npm run build` before browser tests after source changes. Playwright starts and stops its own preview server on port 4173. Screenshots and failure traces are written to ignored `test-results/`. To use an existing Chromium installation, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path.

The browser tests use the explicitly labeled local demo. They also cover portion validation, cancellation, offline persistence, and read-only display of another person's portions. To check the backend after setup, sign in with two Google accounts and verify that each starts with its own profile and records; confirm via the Supabase API that one account cannot select or insert another account's private health rows. Save portions from both accounts and verify that each can read the directory but cannot insert or update the other's portion settings, including attempts to change `account_id`. Confirm anonymous access is denied. Also verify offline saves sync after reconnecting and that pending changes stay with their account when switching users.

## Storage and offline behavior

- Protein targets accept 0.1–5 g/kg in 0.1 increments; fat targets accept 15–30% in 1% increments. The original presets remain available as shortcuts.
- Profiles store birthdate, sex used by the equations, height, activity, and macro/weekly-goal settings.
- Portions store one setting per account: a name chosen for the shared list, meat in raw grams, and an uncooked carb ingredient (for example dry rice or pasta) in raw grams per portion. Edit these in your profile; the Portions tab displays the shared list. Weights accept 0–5,000 g in 0.1 g steps; zero supports omitting an ingredient group. Registered users see saved portions from all users but can change only their own. The list exposes no emails or health records. The demo keeps its portions on the device. Recipe scaling is not implemented yet; future recipes can reference each setting by its stable account ID.
- Body entries store weight, optional measurements, optional complete four-site calipers (biceps, triceps, subscapular, suprailiac), and a Durnin–Womersley method marker with the body-fat estimate. Sex and age on the entry date select the percentage column in [Durnin & Womersley (1974), Table 9, p. 95](https://doi.org/10.1079/BJN19740060). The hint shows the selected band and total. Exact rows use the published percentage; other totals interpolate linearly between adjacent rows. Totals outside the selected column's published range produce no estimate.
- The [static male/female reference tables](public/reference/durnin-womersley.html) are served at `/reference/durnin-womersley.html`, linked from the form, and cached for offline use. The published youngest bands are male 17–29 and female 16–29; the app accepts adults 18+. Ages 50+ use the final column, including ages beyond the original sample (men through 72, women through 68). The reference is a checked-in static HTML file. A unit test verifies every table cell against the calculator’s JSON, so no generation script is needed.
- Saved four-site body-fat history is not recalculated when a profile changes. The database cleanup migration deletes obsolete three-site readings and estimates while retaining weight and circumference history. Only complete Durnin–Womersley four-site estimates are supported. Clearing all four fields removes an estimate.
- Nutrition uses the latest dated weight and current profile. History differences and the dashed calorie target line use the **current** target. Macros are rounded for display only.
- Dates are local calendar dates, never converted from a UTC timestamp. The database permits a one-day timezone margin; the form rejects dates after local today.
- Female profiles can log period start and end dates on Body. The optional weight chart overlay shades recorded period days; it does not estimate other cycle phases.
- The original browser storage identifiers and initial SQL migration filename remain stable for compatibility with existing installations.
- IndexedDB stores each account's records and a durable pending-write queue. Writes update the visible app only after local storage succeeds. Repeated saves of a date replace that entry. Failed uploads remain queued and retry on reconnection, focus, every 30 seconds while pending, or **Retry**.
- The queue prioritizes the profile before dependent entries. An edit made while an older save uploads remains pending until that newer revision is acknowledged. The server uses last-received-save behavior for the same account/date; it does not merge fields across devices.
- Sign-out hides account data and stops further queued uploads. Local records and pending saves remain on this device and are loaded only when that account signs in again. The sidebar shows pending changes before sign-out. Returning to an account after sign-out requires online authentication; an already signed-in account with cached data can log offline. An expired session may need online reauthentication to reopen the app or sync.
- The service worker caches the application shell and its assets, not Supabase API responses. First sign-in and initial account loading need a connection. Offline saves sync while the app is open; OS background synchronization is not required.

The estimates use the formulas in `goal.md`, with validation for adults aged 18–120. They are estimates rather than measured metabolism/body composition. No food database, workouts, or social features are included.

## Install and deploy

Deploy `dist/` to a static host over HTTPS. Configure the host to serve `index.html` for application routes such as `/nutrition`, `/portions`, and `/account`; otherwise direct navigation will return 404 before the service worker is installed. Build with the public Supabase environment variables set and allow the deployed origin in Supabase's redirect settings. The build assumes the app lives at the domain root.

The production build creates `manifest.webmanifest`, `sw.js`, and install icons. Chromium browsers offer an **Install** prompt when supported; Safari users can use Share → Add to Home Screen. Service workers require HTTPS or localhost. New versions show a reload prompt so an update does not silently discard an unfinished form.

No site has been published. Regenerate the code-drawn icons with `npm run icons` if changing the branding.

See [`goal.md`](goal.md) for the brief and [`docs/implementation-plan.md`](docs/implementation-plan.md) for the approved approach.
