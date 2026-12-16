import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.argv[2] || "gist-jewellery";
const ASSETS = path.join(ROOT, "assets");

// Files fetched under the exact names the page's dynamic loader builds:
// "assets/c16874eac5-tilda-searchwidget-" + "1.0.min.js"
const extraFiles = [
  ["https://static.tildacdn.com/js/tilda-searchwidget-1.0.min.js", "c16874eac5-tilda-searchwidget-1.0.min.js"],
  ["https://static.tildacdn.com/css/tilda-searchwidget-1.0.min.css", "a3015cb197-tilda-searchwidget-1.0.min.css"],
];

for (const [url, name] of extraFiles) {
  const res = await fetch(url);
  console.log(res.status, url, "->", name);
  if (res.ok) {
    await fs.writeFile(path.join(ASSETS, name), Buffer.from(await res.arrayBuffer()));
  }
}

const files = (await fs.readdir(ROOT)).filter((f) => f.endsWith(".html"));

for (const file of files) {
  const p = path.join(ROOT, file);
  let html = await fs.readFile(p, "utf8");

  // restore dns-prefetch to real hosts
  html = html.replace(/href="assets\/1e69b2643b-file"/g, 'href="https://ws.tildacdn.com"');
  html = html.replace(/href="assets\/cbf2e2f28e-file"/g, 'href="https://static.tildacdn.com"');

  // internal links
  html = html.replace(/(href|action)=["']\/privacy\/?["']/g, '$1="privacy.html"');
  html = html.replace(/(href|action)=["']\/approval\/?["']/g, '$1="approval.html"');
  html = html.replace(/https:\/\/gistjewellery\.ru\/tproduct\/184799430953-nabor-serdechko-s-mishkami/g, "tproduct-nabor-serdechko-s-mishkami.html");
  html = html.replace(/href=["']https:\/\/gistjewellery\.ru\/?["']/g, 'href="index.html"');

  await fs.writeFile(p, html, "utf8");
  console.log("fixed", file);
}
