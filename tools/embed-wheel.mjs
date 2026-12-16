import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.argv[2] || "gist-jewellery";
const WHEEL_SRC =
  process.argv[3] ||
  path.join(process.env.USERPROFILE || process.env.HOME, "Downloads", "gist-fortune-wheel-tilda.html");

let src = await fs.readFile(WHEEL_SRC, "utf8");

// remove the trailing Cloudflare challenge snippet that got captured with the file
const cfIndex = src.indexOf('<script>(function(){function c(){var b=a.contentDocument');
if (cfIndex !== -1) {
  src = src.slice(0, cfIndex).trimEnd();
}

await fs.mkdir(path.join(ROOT, "fortune-wheel"), { recursive: true });
await fs.writeFile(path.join(ROOT, "fortune-wheel", "gist-fortune-wheel-tilda.html"), src, "utf8");

const indexPath = path.join(ROOT, "index.html");
let index = await fs.readFile(indexPath, "utf8");

if (index.includes('id="gj-fortune-wheel"')) {
  console.log("wheel already embedded, skipping");
} else {
  const closeBody = index.lastIndexOf("</body>");
  if (closeBody === -1) throw new Error("</body> not found");
  index = index.slice(0, closeBody) + "\n<!-- Gist Fortune Wheel -->\n" + src + "\n" + index.slice(closeBody);
  await fs.writeFile(indexPath, index, "utf8");
  console.log("wheel embedded into index.html");
}

console.log("wheel saved to fortune-wheel/gist-fortune-wheel-tilda.html, length:", src.length);
