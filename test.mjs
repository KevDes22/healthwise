import { chromium } from "playwright-core";
import fs from "node:fs";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage();
p.on("pageerror", (e) => console.log(e.message));
p.setDefaultTimeout(4000);
const base = process.env.PAGES_TEST
  ? "http://localhost:8794"
  : "http://localhost:8787";
await p.goto(base);
await p.waitForSelector("section");
await p.screenshot({ path: "/tmp/home.png" });
await p.setViewportSize({ width: 390, height: 844 });
await p.screenshot({ path: "/tmp/mobile.png" });
await p.goto(base + "/admin");
await p.fill("[name=name]", "admin");
await p.fill(
  "[name=key]",
  fs.readFileSync(".dev.vars", "utf8").trim().split("=")[1],
);
await p.click("form button");
await p.waitForSelector("aside");
const image = fs.readFileSync("public/0.webp");
const upload = await p.request.post(base + "/api/upload", {
  data: image,
  headers: { Origin: base, "Content-Type": "image/webp" },
});
if (!upload.ok()) throw Error("Upload failed: " + upload.status());
const media = await fetch(base + (await upload.json()));
if (
  media.headers.get("content-type") !== "image/webp" ||
  !image.equals(Buffer.from(await media.arrayBuffer()))
)
  throw Error("KV round trip failed");
console.log("KV image upload and guest download passed");
const run = await p.evaluate(async () => {
  async function send(action, data, status = 200) {
    const r = await fetch("/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (r.status !== status) throw Error(action + " " + r.status);
    return r.json();
  }
  const name = "test" + Date.now(),
    key = await send("user", { name });
  const post = {
    id: "post" + Date.now(),
    title: "Test",
    body: "Test",
    type: "Article",
    topic: "Fitness",
    status: "Published",
  };
  await send("logout", {});
  await send("login", { name, key });
  await send("save", post, 403);
  await send("save", { ...post, status: "Pending" });
  await send("logout", {});
  if (
    (await (await fetch("/api/site")).json()).posts.some(
      (x) => x.id === post.id,
    )
  )
    throw Error("Leak");
  return { name, post };
});
await p.evaluate(
  async ({ run, key }) => {
    async function send(action, data) {
      const r = await fetch("/api/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw Error(action);
    }
    await send("login", { name: "admin", key });
    await send("save", run.post);
    await send("user", { name: run.name, remove: true });
  },
  { run, key: fs.readFileSync(".dev.vars", "utf8").trim().split("=")[1] },
);
const guest = await b.newPage();
await guest.goto(base + "/blog/" + run.post.id + "-test");
await guest.waitForSelector("article button");
await p.evaluate(
  (post) =>
    fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...post, status: "Deleted" }),
    }),
  run.post,
);
console.log("Publishing workflow passed");
await b.close();
