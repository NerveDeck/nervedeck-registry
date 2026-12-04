# NerveDeck app site

What the desktop app and plugins call, at https://app.nervedeck.harshalkudale.com. A plain Cloudflare
Worker with static assets, kept apart from the landing/payments site (`nervedeck-website`) so registry
updates never redeploy checkout or licensing.

| Path | What |
|---|---|
| `/plugins/index.json` | Plugin catalog: one entry per plugin, its latest release |
| `/plugins/<id>.json`, `/plugins/<id>/readme.md` | A plugin's actions, changelog, versions and readme |
| `/themes/registry.json` | Themes for the overlay and the phone deck |
| `POST /api/google/token` | OAuth token form (`authorization_code` with PKCE, or `refresh_token`) → Google tokens for the YouTube plugin; holds the client secret |

## Develop and deploy

```bash
npm install
cp .dev.vars.example .dev.vars   # local secrets
npm run dev
npx wrangler secret put GOOGLE_CLIENT_SECRET
npm run deploy
```

The Google OAuth client (Desktop app, id in `wrangler.jsonc`) is used only with
`http://127.0.0.1:47812/callback`.

## Catalog

This repo maintains the plugin and theme registries. `catalog/` holds the sources, `scripts/build.mjs`
reads their GitHub releases and writes `public/`, and `.github/workflows/catalog.yml` runs it and
commits; the push redeploys. Bundles and theme zips stay on the GitHub releases.

| Source | What |
|---|---|
| `catalog/plugins/<id>.toml` | One per plugin: `repo`, `first_party`, `featured`, `sort`, `tags`. A plugin's versions are that repo's `<id>-v<version>` releases. |
| `catalog/themes.toml` | The theme repo (its latest release's `registry.json`). |

A companion is not listed here: the plugin that needs it points to it (`<id>/companions.json` in its repo).
The build runs on a `plugin-released` / `theme-released` dispatch (a GitHub App set up as
`CATALOG_APP_ID`), on pushes to `catalog/`, nightly and by hand.

```bash
npm ci
npm run catalog   # uses `gh auth token`
```


## App updates and downloads

Not here. The app's release files and update manifests are in R2 and served by the website
(`nervedeck-website`, `/updates/*` and `/download/*`). This site never touches R2.

## New domain

Add the new host to `routes` in `wrangler.jsonc` and keep the old one while shipped apps call it. Then change
`SITE` in `scripts/build.mjs`, `THEMES_BASE` in the app, `APP_SITE_URL` on the website and the plugins repo's
`NERVEDECK_GOOGLE_TOKEN_URL` variable.
