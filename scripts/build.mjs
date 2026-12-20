// Catalog builder: the static files GitHub Pages serves (https://nervedeck.github.io/nervedeck-registry).
//   public/plugins/index.json          one entry per plugin in catalog/plugins/*.toml
//   public/plugins/<id>.json           its actions, changelog and versions
//   public/plugins/<id>/readme.md
//   public/themes/registry.json        the theme repo's latest release (overlay and deck themes)
//
// A plugin's versions are its releases tagged <id>-v<version> in the repo its TOML names. Each release
// holds <id>.json (written by the plugin repo's scripts/release.py), <uuid>.ndplugin and readme.md.
// Everything is rebuilt from GitHub on every run; files are rewritten only when their content changes.
//
//   node scripts/build.mjs     (needs GH_TOKEN / GITHUB_TOKEN, or `gh auth token`)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse as parseToml } from "smol-toml";

const SITE = "https://nervedeck.github.io/nervedeck-registry";
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || execFileSync("gh", ["auth", "token"]).toString().trim();
const warn = (msg) => console.warn(`::warning::${msg}`);

async function gh(path, { allow404 = false } = {}) {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (allow404 && res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function download(url) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`download ${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const releases = new Map();
/** Every published release of a repo. */
function releasesOf(repo) {
  if (!releases.has(repo)) {
    releases.set(
      repo,
      (async () => {
        const all = [];
        for (let page = 1; ; page++) {
          const batch = (await gh(`repos/${repo}/releases?per_page=100&page=${page}`, { allow404: true })) ?? [];
          all.push(...batch.filter((r) => !r.draft));
          if (batch.length < 100) return all;
        }
      })(),
    );
  }
  return releases.get(repo);
}

const newerFirst = (a, b) => b.version.localeCompare(a.version, "en", { numeric: true });

function write(file, content) {
  if (existsSync(file) && readFileSync(file).equals(Buffer.from(content))) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  console.log(`wrote ${file}`);
}
const writeJson = (file, value) => write(file, JSON.stringify(value, null, 2) + "\n");

// ---------- plugins ----------
const sources = readdirSync("catalog/plugins")
  .filter((f) => f.endsWith(".toml"))
  .sort()
  .map((f) => parseToml(readFileSync(join("catalog/plugins", f), "utf8")));

const index = [];
for (const src of sources) {
  if (!/^[a-z0-9-]+$/.test(src.id ?? "") || !src.repo) throw new Error(`catalog/plugins: ${src.id}: id and repo are required`);
  const prefix = `${src.id}-v`;
  const versions = (await releasesOf(src.repo))
    .filter((r) => r.tag_name.startsWith(prefix) && /^\d+\.\d+\.\d+$/.test(r.tag_name.slice(prefix.length)))
    .map((r) => ({ version: r.tag_name.slice(prefix.length), release: r }))
    .sort(newerFirst);
  if (!versions.length) continue; // not released yet
  const { version, release } = versions[0];
  const asset = (name) => release.assets.find((a) => a.name === name);
  const meta = asset(`${src.id}.json`);
  const bundle = release.assets.find((a) => a.name.endsWith(".ndplugin"));
  if (!meta || !bundle) {
    warn(`${src.id} ${version}: no ${meta ? ".ndplugin" : `${src.id}.json`} in the release`);
    continue;
  }
  const e = JSON.parse((await download(meta.browser_download_url)).toString());
  const repository = `https://github.com/${src.repo}`;
  const file = {
    url: bundle.browser_download_url,
    sha256: bundle.digest?.replace(/^sha256:/, "") ?? null,
    size: bundle.size,
  };
  const readme = asset("readme.md");
  if (readme) write(`public/plugins/${src.id}/readme.md`, await download(readme.browser_download_url));
  const latest = {
    version,
    released: release.published_at,
    readmeUrl: readme ? `${SITE}/plugins/${src.id}/readme.md` : null,
    platforms: Object.fromEntries(e.platforms.map((os) => [os, file])),
  };
  const entry = {
    id: src.id,
    uuid: e.uuid,
    name: e.name,
    summary: src.summary ?? e.description,
    description: e.description,
    author: e.author,
    tags: src.tags ?? [],
    iconUrl: e.icon ? `https://raw.githubusercontent.com/${src.repo}/${release.tag_name}/${e.icon}` : null,
    firstParty: !!src.first_party,
    featured: !!src.featured,
    repository,
    companions: e.companions ?? [],
    latest,
    detail: `/plugins/${src.id}.json`,
  };
  writeJson(`public/plugins/${src.id}.json`, {
    id: src.id,
    name: e.name,
    repository,
    latest,
    changelog: release.body?.trim() || null,
    versions: versions.map((v) => ({ version: v.version, tag: v.release.tag_name, released: v.release.published_at })),
    actions: e.actions,
    companions: entry.companions,
  });
  index.push({ sort: src.sort ?? 1000, entry });
}
index.sort((a, b) => Number(b.entry.featured) - Number(a.entry.featured) || a.sort - b.sort || a.entry.name.localeCompare(b.entry.name));
writeJson("public/plugins/index.json", { plugins: index.map((i) => i.entry) });

// Output of plugins no longer listed.
const listed = new Set(index.map((i) => i.entry.id));
for (const name of readdirSync("public/plugins")) {
  const id = name.replace(/\.json$/, "");
  if (name !== "index.json" && !listed.has(id)) rmSync(join("public/plugins", name), { recursive: true, force: true });
}

// ---------- themes ----------
const themes = parseToml(readFileSync("catalog/themes.toml", "utf8"));
const latestTheme = await gh(`repos/${themes.repo}/releases/latest`, { allow404: true });
const themeAsset = latestTheme?.assets.find((a) => a.name === "registry.json");
if (!themeAsset) {
  warn(`themes: ${themes.repo} latest release has no registry.json`);
  if (!existsSync("public/themes/registry.json")) writeJson("public/themes/registry.json", { themes: [] });
} else {
  const registry = JSON.parse((await download(themeAsset.browser_download_url)).toString());
  if (!registry.themes?.length) throw new Error("themes: registry.json lists no themes");
  writeJson("public/themes/registry.json", registry);
}

console.log(`${index.length} plugin(s)`);
