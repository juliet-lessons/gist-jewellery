import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.argv[2] || "gist-jewellery";
const ASSETS_DIR = path.join(ROOT, "assets");

const PAGES = [
  { url: "https://gistjewellery.ru/", file: "index.html" },
  { url: "https://gistjewellery.ru/privacy", file: "privacy.html" },
  { url: "https://gistjewellery.ru/approval", file: "approval.html" },
  {
    url: "https://gistjewellery.ru/tproduct/184799430953-nabor-serdechko-s-mishkami",
    file: "tproduct-nabor-serdechko-s-mishkami.html",
  },
  { url: "https://gistjewellery.ru/404", file: "404.html" },
];

const RESOURCE_EXT =
  /\.(?:css|js|mjs|png|jpe?g|webp|gif|svg|avif|ico|woff2?|ttf|eot|otf|mp4|webm|mp3|json)(?:$|[?#])/i;

const RESOURCE_HOSTS = /tildacdn\.com|tildaapi\.com|tilda\.ws|tildastatic\.com/i;

function isResourceUrl(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
    if (RESOURCE_EXT.test(u.pathname)) return true;
    if (RESOURCE_HOSTS.test(u.hostname) && !/\.(?:html?|php)(?:$|[?#])/i.test(u.pathname))
      return true;
    return false;
  } catch {
    return false;
  }
}

function extensionOf(url) {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\.([a-z0-9]{2,5})$/i);
    return m ? m[1].toLowerCase() : "bin";
  } catch {
    return "bin";
  }
}

const nameCache = new Map();
function localName(url) {
  if (nameCache.has(url)) return nameCache.get(url);
  const hash = crypto.createHash("sha1").update(url).digest("hex").slice(0, 10);
  const base = (() => {
    try {
      const u = new URL(url);
      const seg = u.pathname.split("/").filter(Boolean).pop() || "file";
      return seg.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);
    } catch {
      return "file";
    }
  })();
  const name = `${hash}-${base}`;
  nameCache.set(url, name);
  return name;
}

const downloaded = new Map(); // url -> localName
const failed = [];

async function downloadAsset(url) {
  if (downloaded.has(url)) return downloaded.get(url);
  const name = localName(url);
  downloaded.set(url, name);

  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      redirect: "follow",
    });
    if (!res.ok) {
      failed.push({ url, status: res.status });
      return null;
    }
    const type = res.headers.get("content-type") || "";
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(path.join(ASSETS_DIR, name), buf);
    downloaded.set(url, name);
    return name;
  } catch (error) {
    failed.push({ url, error: String(error) });
    return null;
  }
}

function normalizeUrl(raw, baseUrl) {
  let value = raw.trim();
  if (!value) return null;
  if (value.startsWith("//")) value = "https:" + value;
  try {
    return new URL(value, baseUrl).href;
  } catch {
    return null;
  }
}

function collectUrls(text, baseUrl) {
  const found = new Set();
  const re = /(?:https?:)?\/\/[^\s"'<>()]+/g;
  let m;
  while ((m = re.exec(text))) {
    const url = normalizeUrl(m[0], baseUrl);
    if (url && isResourceUrl(url)) found.add(url);
  }
  // CSS url(...) with relative links
  const cssRe = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
  while ((m = cssRe.exec(text))) {
    const raw = m[1].trim();
    if (raw.startsWith("data:")) continue;
    const url = normalizeUrl(raw, baseUrl);
    if (url && isResourceUrl(url)) found.add(url);
  }
  return found;
}

function replaceUrls(text, baseUrl, prefix) {
  // Replace absolute and protocol-relative URLs
  return text.replace(/(?:https?:)?\/\/[^\s"'<>()]+/g, (match) => {
    const url = normalizeUrl(match, baseUrl);
    if (url && downloaded.has(url)) {
      const name = downloaded.get(url);
      // Preserve trailing punctuation that may belong to the text
      return prefix + name;
    }
    return match;
  });
}

function rewriteCss(css, baseUrl) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (full, quote, raw) => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("data:")) return full;
    const url = normalizeUrl(trimmed, baseUrl);
    if (url && downloaded.has(url)) {
      return `url(${quote}${downloaded.get(url)}${quote})`;
    }
    return full;
  });
}

async function processCss(url, baseName) {
  const filePath = path.join(ASSETS_DIR, baseName);
  let css;
  try {
    css = await fs.readFile(filePath, "utf8");
  } catch {
    return;
  }
  const nested = collectUrls(css, url);
  await runPool([...nested].filter((u) => !u.endsWith(".css")), 8);
  // download nested CSS regardless and process later (simple recursion guard)
  for (const nestedUrl of nested) {
    if (nestedUrl.endsWith(".css")) {
      const n = await downloadAsset(nestedUrl);
      if (n) await processCss(nestedUrl, n);
    }
  }
  const rewritten = rewriteCss(css, url);
  if (rewritten !== css) {
    await fs.writeFile(filePath, rewritten, "utf8");
  }
}

async function runPool(urls, limit = 6) {
  const queue = [...urls];
  const workers = new Array(Math.min(limit, queue.length)).fill(0).map(async () => {
    while (queue.length) {
      const url = queue.shift();
      await downloadAsset(url);
    }
  });
  await Promise.all(workers);
}

async function main() {
  await fs.mkdir(ASSETS_DIR, { recursive: true });

  const pagesHtml = [];
  for (const page of PAGES) {
    try {
      const res = await fetch(page.url, {
        headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
        redirect: "follow",
      });
      const html = await res.text();
      console.log(`PAGE ${res.status} ${page.url} -> ${page.file} (${html.length} chars)`);
      pagesHtml.push({ ...page, html, finalUrl: res.url || page.url, status: res.status });
    } catch (error) {
      console.log(`PAGE ERROR ${page.url}: ${error}`);
      failed.push({ url: page.url, error: String(error) });
    }
  }

  const allResources = new Set();
  for (const p of pagesHtml) {
    for (const u of collectUrls(p.html, p.finalUrl)) allResources.add(u);
  }
  const resourceList = [...allResources];
  console.log(`RESOURCES: ${resourceList.length}`);
  await runPool(resourceList, 8);

  // process CSS files recursively
  for (const p of pagesHtml) {
    for (const u of collectUrls(p.html, p.finalUrl)) {
      if (u.endsWith(".css") && downloaded.has(u)) {
        await processCss(u, downloaded.get(u));
      }
    }
  }

  // rewrite and save pages
  for (const p of pagesHtml) {
    let html = replaceUrls(p.html, p.finalUrl, "assets/");
    // handle relative asset paths that now point to assets/ (root page level)
    await fs.writeFile(path.join(ROOT, p.file), html, "utf8");
    console.log(`WROTE ${p.file}`);
  }

  await fs.writeFile(
    path.join(ROOT, "tools", "snapshot-report.json"),
    JSON.stringify(
      {
        pages: pagesHtml.map((p) => ({ url: p.url, file: p.file, status: p.status })),
        downloaded: Object.fromEntries(downloaded),
        failed,
      },
      null,
      2
    )
  );
  console.log(`DONE. assets=${downloaded.size} failed=${failed.length}`);
  if (failed.length) console.log(JSON.stringify(failed.slice(0, 30), null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
