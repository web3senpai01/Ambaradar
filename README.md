# AmbaRadar

Verified Web3 ambassador & creator program directory with live auto-scanning, match scoring, and direct official links.

**Live app:** [https://ambaradar.apps.grok.bot](https://ambaradar.apps.grok.bot)

AmbaRadar is a source-verified directory of open Web3 ambassador and creator programs, curated by [@Senpai_o1](https://x.com/Senpai_o1). Every listing includes the project's official X profile and the original announcement, so you can apply from the source.

## Features

- **104 verified programs across 9 niches** — L1 & Infrastructure, DeFi, Wallets & Payments, AI & Web3, CEX & Exchanges, Gaming & Metaverse, DePIN & RWA, Campus & Student, and Creator Networks.
- **Official verification links** — clickable project X profiles plus the original X announcement used to verify each listing.
- **Region tags** — listings limited to specific regions show those regions on the card.
- **Find My Match %** — compatibility scoring based on role, niche, and follower range.
- **Bookmarks & Applied tracker** — saved and applied programs stay in the browser. No sign-in required.
- **Quick view tabs** — `All Open`, `New in 24h`, `Closing Soon`, `Paid / USDC`, `Saved`, and `Applied`.
- **Deep-link sharing** — open or share a listing with `/?program=<id>`.
- **Automatic expired-listing cleanup** — programs past their deadline drop off the live directory.
- **X Profile & Bio Audit** — a free client-side audit at [`/profile-audit`](https://ambaradar.apps.grok.bot/profile-audit).

## Tech stack

- [Next.js](https://nextjs.org/) 15 (App Router, Turbopack)
- React 19 and TypeScript
- Tailwind CSS 4
- PostgreSQL / PGlite for program submissions

## Local setup

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

The development server starts at [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
```

Then start the production server with `npm start`.

Program submissions are stored in Postgres when `DATABASE_URL` is set, and in local PGlite otherwise.

## Scripts

- `npm run dev` — local server
- `npm run build` — production build and migrations
- `npm start` — serve the production build
- `npm run lint` — ESLint

## Catalog data

The verified catalog lives in `src/data/programs.json`. Refresh that file to update the directory. `src/data/catalog.ts` types and exports it for the app.

## Project layout

```
src/app/            Next.js routes, Profile Audit page, and API handlers
src/components/     Directory UI, match flow, Profile Audit, and radar visuals
src/data/           Program catalog, niche metadata, and audit sources
src/lib/            Matching, deadlines, bookmarks, profile audit, and persistence
migrations/         SQL for program submissions
public/             Favicon and social preview image
```
