# NerveDeck registry

[![Catalog](https://github.com/NerveDeck/nervedeck-registry/actions/workflows/catalog.yml/badge.svg)](https://github.com/NerveDeck/nervedeck-registry/actions/workflows/catalog.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
[![Stars](https://img.shields.io/github/stars/NerveDeck/nervedeck-registry?style=flat)](https://github.com/NerveDeck/nervedeck-registry/stargazers)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-buy_me_a_coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/codewrath)
[![GitHub Sponsors](https://img.shields.io/badge/GitHub_Sponsors-sponsor-EA4AAA?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/HarshalKudale)

The plugin and theme registries the NerveDeck app reads. They are static files, published with GitHub
Pages at **https://nervedeck.github.io/nervedeck-registry**. There is no server and no account.

| Path | What |
|---|---|
| `/plugins/index.json` | Plugin catalog: one entry per plugin, its latest release |
| `/plugins/<id>.json`, `/plugins/<id>/readme.md` | A plugin's actions, changelog, versions and readme |
| `/themes/registry.json` | Themes for the overlay and the phone deck |

Bundles (`.ndplugin`) and theme zips stay on the GitHub releases of
[nervedeck-plugins](https://github.com/NerveDeck/nervedeck-plugins) and
[nervedeck-themes](https://github.com/NerveDeck/nervedeck-themes); the catalog only points at them, with
each file's SHA-256 from GitHub.

## Catalog

`catalog/` holds the sources, `scripts/build.mjs` reads their GitHub releases and writes `public/`, and
`.github/workflows/catalog.yml` runs it, commits and deploys `public/` to Pages.

| Source | What |
|---|---|
| `catalog/plugins/<id>.toml` | One per plugin: `repo`, `first_party`, `featured`, `sort`, `tags`. A plugin's versions are that repo's `<id>-v<version>` releases. |
| `catalog/themes.toml` | The theme repo (its latest release's `registry.json`). |

A companion is not listed here: the plugin that needs it points to it (`<id>/companions.json` in its repo).
The build runs on a `plugin-released` / `theme-released` dispatch (sent with a GitHub App set up as
`CATALOG_APP_ID` in the plugin and theme repos), on pushes to `catalog/` or `public/`, nightly and by hand.

```bash
npm ci
npm run catalog   # uses GH_TOKEN, or `gh auth token`
```

## App updates and downloads

Not here: the app's releases are on [NerveDeck/nervedeck](https://github.com/NerveDeck/nervedeck/releases).

## License

GNU AGPL 3.0 or later, see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Contributions go under the
[CLA](https://github.com/NerveDeck/.github/blob/master/CLA.md).
