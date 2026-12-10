# Catch Ledger

Private osu!catch progress journal, starring Miso.

- `data/` – every snapshot, milestone, quest, bounty and gallery entry. The site is built from these files.
- `scripts/sync.mjs` – pulls the profile from the osu! API v2, writes a snapshot, stamps milestones, advances quests.
- `.github/workflows/sync.yml` – runs the sync every 4 hours and commits changes. Netlify redeploys on each commit.

## Secrets (repo Settings → Secrets and variables → Actions)
- `OSU_CLIENT_ID`, `OSU_CLIENT_SECRET` – from an OAuth app at https://osu.ppy.sh/home/account/edit#oauth
- `OSU_USER` – set in `.github/workflows/sync.yml` (currently 15058232, overlordHONESTY)

## Adding things by hand
- Screenshot: drop the image in `public/gallery/`, add an entry to `data/gallery.json`, and optionally set `screenshot` on the matching play in `data/topPlays.json`.
- New quest: add an entry to `open` in `data/milestones.json` with `kind` = `pass`, `fc` or `top-pp`.

## Local
`npm install && npm run dev`
