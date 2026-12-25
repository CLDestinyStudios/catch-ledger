# Catch Ledger

Private osu! progress journal, starring Miso. The campaign: **5 digits in every mode**.

- `data/campaign.json` – the goal, the starting rank in each mode, and when each one got in.
- `data/stats.json`, `data/topPlays.json` – catch snapshots and best plays.
- `data/modes/*.json` – the same for standard (`osu`), taiko and mania.
- `data/milestones.json` – every stamp and open mission. A stamp with no `mode` belongs to catch.
- `data/starCache.json` – star ratings with mods applied, so the sync only asks once per map.
- `scripts/sync.mjs` – pulls all four modes from the osu! API v2, stamps milestones, checks the campaign. If one mode fails, the others still save.
- `.github/workflows/sync.yml` – runs the sync every 4 hours and commits changes. The host redeploys on each commit to `main`.
- `src/` – the site. Each mode has its own colors (`data-mode` in `src/styles.css`): red catch, white standard, black mania, yellow taiko. All art in `src/components/Art.jsx` is original. Open a mode directly with `#catch`, `#standard`, `#mania` or `#taiko`.

## Hosting (Cloudflare Pages)
- Framework preset: Vite. Build command `npm run build`, output directory `dist`, production branch `main`.
- `public/_headers` keeps the site out of search engines (same header `netlify.toml` sets on Netlify). `.node-version` pins Node 22.
- `netlify.toml` only matters while the old Netlify site is still connected.

## Sync now button
- The header's **Sync now** button calls `/api/sync` on the Worker (`worker/index.js`), which starts `sync.yml` through GitHub's API and refuses while a sync is running or within 3 minutes of the last one.
- It needs the Worker secret `GITHUB_TOKEN` (Cloudflare → Workers & Pages → catch-ledger → Settings → Variables and Secrets): a fine-grained GitHub token for this repo only with **Actions: Read and write**.
- After the run, the page waits for `/version.json` to show the new commit, then reloads.

## Secrets (repo Settings → Secrets and variables → Actions)
- `OSU_CLIENT_ID`, `OSU_CLIENT_SECRET` – from an OAuth app at https://osu.ppy.sh/home/account/edit#oauth
- `OSU_USER` – set in `.github/workflows/sync.yml` (currently 15058232, overlordHONESTY)

## Adding things by hand
- Screenshot: drop the image in `public/gallery/`, add an entry to `data/gallery.json`, and optionally set `screenshot` on the matching play in `data/topPlays.json`.
- New catch mission: add an entry to `open` in `data/milestones.json` with `kind` = `pass`, `fc` or `top-pp`.

## Local
`npm install && npm run dev`
