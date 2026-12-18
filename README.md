# Catch Ledger

Private osu!catch progress journal, starring Miso.

- `data/` – every snapshot, milestone, quest, bounty and gallery entry. The site is built from these files.
- `scripts/sync.mjs` – pulls the profile from the osu! API v2, writes a snapshot, stamps milestones, advances quests.
- `.github/workflows/sync.yml` – runs the sync every 30 minutes and commits only when something changed. The host redeploys on each commit to `main`.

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
- New quest: add an entry to `open` in `data/milestones.json` with `kind` = `pass`, `fc` or `top-pp`.

## Local
`npm install && npm run dev`
