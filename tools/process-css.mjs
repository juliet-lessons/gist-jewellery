import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.argv[2] || "gist-jewellery";
const ASSETS = path.join(ROOT, "assets");
const report = JSON.parse(await fs.readFile(path.join(ROOT, "tools", "snapshot-report.json"), "utf8"));
const downloaded = new Map(Object.entries(report.downloaded)); // url -> filename
const failed = [];

function nameFor(url) {
  if (downloaded.has(url)) return downloaded.get(url);
  const hash = crypto.createHash("sha1").update(url).digest("hex").slice(0, 10);
  let seg = "file";
  try {
    seg = new URL(url).pathname.split("/").filter(Boolean).pop() || "file";
  } catch {}
  seg = seg.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);
  const name = `${hash}-${seg}`;
  downloaded.set(url, name);
  return name;
}

function normalize(raw, base) {
  const v = raw.trim();
  if (!v || v.startsWith("data:") || v.startsWith("#")) return null;
  try {
    return new URL(v.startsWith("//") ? "https:" + v : v, base).href;
  } catch {
    return null;
  }
}

function isCssAssetUrl(url) {
  return /\.(?:woff2?|ttf|eot|otf|png|jpe?g|webp|gif|svg|avif|ico|css|mp3|mp4|webm)(?:$|[?#])/i.test(url) || /tildacdn\.com/i.test(url);
}

async function ensure(url) {
  const name = nameFor(url);
  const dest = path.join(ASSETS, name);
  try {
    await fs.access(dest);
    return name;
  } catch {}
  try {
    const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } });
    if (!res.ok) {
      failed.push({ url, status: res.status });
      return null;
    }
    await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
    console.log("downloaded", res.status, url, "->", name);
    return name;
  } catch (e) {
    failed.push({ url, error: String(e) });
    return null;
  }
}

const cssEntries = [...downloaded.entries()].filter(([url]) => /\.css(?:$|[?#])/i.test(url));
console.log("CSS files:", cssEntries.length);

for (let pass = 0; pass < 2; pass += 1) {
  for (const [cssUrl, filename] of cssEntries) {
    const p = path.join(ASSETS, filename);
    let css;
    try {
      css = await fs.readFile(p, "utf8");
    } catch {
      continue;
    }
    const urls = new Set();
    for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
      const u = normalize(m[2], cssUrl);
      if (u && isCssAssetUrl(u)) urls.add(u);
    }
    for (const u of urls) {
      if (/\.css(?:$|[?#])/i.test(u)) continue;
      await ensure(u);
    }
    const next = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (full, q, raw) => {
      const u = normalize(raw, cssUrl);
      if (u && downloaded.has(u) && isCssAssetUrl(u)) {
        return `url(${q}${downloaded.get(u)}${q})`;
      }
      return full;
    });
    if (next !== css) {
      await fs.writeFile(p, next, "utf8");
      console.log("rewrote", filename);
    }
  }
}

// keep report map updated
report.downloaded = Object.fromEntries(downloaded);
report.failed = [...(report.failed || []), ...failed];
await fs.writeFile(path.join(ROOT, "tools", "snapshot-report.json"), JSON.stringify(report, null, 2), "utf8");
console.log("done, failed:", failed.length, failed.slice(0, 10));
