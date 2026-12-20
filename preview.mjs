import fs from "node:fs";
import { seed, topics } from "./seed.js";
const read = (p) => fs.readFileSync("public/" + p, "utf8");
const encode = (file, type) =>
  "data:" +
  type +
  ";base64," +
  fs.readFileSync("public/" + file).toString("base64");
const css = read("app.css").replace(
  /url\(([^)]+woff2)\)/g,
  (_, f) => "url(" + encode(f, "font/woff2") + ")",
);
const images = Object.fromEntries(
  [...new Set(seed.map((x) => x.image))].map((f) => [
    f,
    encode(f.slice(1), "image/webp"),
  ]),
);
const script =
  "window.demo=" +
  JSON.stringify({ settings: { name: "HealthWise", topics }, posts: seed }) +
  ";const photos=" +
  JSON.stringify(images) +
  ";window.demo.posts.forEach(x=>x.image=photos[x.image]);" +
  read("app.js");
fs.writeFileSync(
  "../HealthWise.html",
  read("index.html")
    .replace(/<link[^>]+>/, () => "<style>" + css + "</style>")
    .replace(
      /<link rel="icon"[^>]+>\s*<link rel="icon"[^>]+>/,
      () =>
        '<link rel="icon" href="' +
        encode("favicon.svg", "image/svg+xml") +
        '" />',
    )
    .replace(
      '<script src="/app.js">',
      () => "<script>" + script.replace(/<\/script/gi, "<\\/script"),
    ),
);
