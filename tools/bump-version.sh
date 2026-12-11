#!/usr/bin/env bash
# Stamp css, the module graph, and model URLs with one build id.
# Usage: bash tools/bump-version.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# Prefer the commit you are on. If that id is already in version.json, add a
# UTC timestamp so a release never reuses the cache key phones already have.
HEAD_ID="$(git rev-parse --short HEAD)"
CURRENT="$(node -e "
const fs = require('fs');
try { process.stdout.write(String(JSON.parse(fs.readFileSync('version.json','utf8')).v || '')); }
catch (e) { process.stdout.write(''); }
")"
if [ -n "$CURRENT" ] && [ "$CURRENT" = "$HEAD_ID" ]; then
  V="${HEAD_ID}-$(date -u +%Y%m%d%H%M%S)"
else
  V="$HEAD_ID"
fi
if [ -n "$CURRENT" ] && [ "$CURRENT" = "$V" ]; then
  echo "bump-version: refused to reuse ${V}" >&2
  exit 1
fi
export BUILD_ID="$V"
node --input-type=commonjs <<'JS'
const fs = require("fs");
const path = require("path");

const v = process.env.BUILD_ID;
const root = process.cwd();
// Browsers resolve "./file.js" before an import map can add a query, so the
// version is stamped onto each relative specifier. Three stays on the CDN map.
const specRe = /(from\s+|import\s+)(["'])(\.[^"']+?)(?:\?v=[^"']*)?\2/g;

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (fs.statSync(abs).isDirectory()) walk(abs, out);
    else if (name.endsWith(".js")) out.push(abs);
  }
}

const files = [];
walk(path.join(root, "js"), files);
let stamped = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const next = text.replace(specRe, (_, kw, q, spec) => {
    stamped += 1;
    return `${kw}${q}${spec}?v=${v}${q}`;
  });
  if (next !== text) fs.writeFileSync(file, next);
}

const map = {
  imports: {
    three: "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/",
  },
};

let html = fs.readFileSync(path.join(root, "index.html"), "utf8");
html = html.replace(/data-build="[^"]*"/, `data-build="${v}"`);
html = html.replace(/href="favicon\.svg(?:\?v=[^"]*)?"/, `href="favicon.svg?v=${v}"`);
html = html.replace(/href="css\/style\.css(?:\?v=[^"]*)?"/, `href="css/style.css?v=${v}"`);
html = html.replace(/src="js\/main\.js(?:\?v=[^"]*)?"/, `src="js/main.js?v=${v}"`);
const block = `  <script type="importmap">\n  ${JSON.stringify(map, null, 2).replace(/\n/g, "\n  ")}\n  </script>`;
if (!/<script type="importmap">[\s\S]*?<\/script>/.test(html)) {
  throw new Error("index.html is missing the import map");
}
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, block.trim());
fs.writeFileSync(path.join(root, "index.html"), html);

fs.writeFileSync(path.join(root, "version.json"), JSON.stringify({ v }, null, 2) + "\n");
fs.writeFileSync(
  path.join(root, "js", "version.js"),
  `/** Build id. tools/bump-version.sh rewrites this, version.json, and index.html together. */\nexport const BUILD = ${JSON.stringify(v)};\n`,
);

console.log(`build ${v}: ${stamped} imports`);
JS
