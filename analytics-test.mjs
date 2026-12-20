import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = "http://localhost:8794";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ userAgent: "Mozilla/5.0 ReadingTest" });
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => console.log(e.message));
  const get = async (path) =>
    (await p.request.get(base + "/api/" + path)).json();
  const send = async (action, data) =>
    p.request.post(base + "/api/" + action, {
      headers: { Origin: base },
      data,
    });
  assert.equal((await p.request.get(base + "/api/analytics")).status(), 403);
  const article = async () =>
    (await get("site")).posts.find((x) => x.id === "post0");
  const before = (await article()).views;
  console.log("baseline", before);
  let dropped = false;
  await p.route("**/api/read", async (route) => {
    if (!dropped) {
      dropped = true;
      return route.abort();
    }
    await route.continue();
  });
  const checkpoint = p.waitForRequest(
    (r) => r.url().endsWith("/api/read") && r.postDataJSON().seconds === 5,
    { timeout: 9000 },
  );
  await p.goto(base + "/blog/post0-small-habits-for-a-healthier-life");
  await p.waitForSelector("article .reads");
  await p.locator("#story").scrollIntoViewIfNeeded();
  const event = (await checkpoint).postDataJSON();
  assert.equal((await send("read", event)).status(), 200);
  assert(dropped);
  await p.reload();
  await p.waitForSelector("article .reads");
  assert.equal((await article()).views, before + 1);
  const login = async () =>
    assert.equal(
      (
        await send("login", {
          name: "admin",
          key: fs.readFileSync(".dev.vars", "utf8").trim().split("=")[1],
        })
      ).status(),
      200,
    );
  await login();
  const report = await get("analytics");
  const row = report.rows.find((x) => x.id === "post0");
  console.log(row);
  assert(row.completed && row.engaged && row.seconds >= 5);
  await p.goto(base + "/admin");
  await p.getByText("Analytics", { exact: true }).click();
  await p.waitForSelector(".bars");
  await p.selectOption('[aria-label="Chart metric"]', "audience");
  await p.selectOption('[aria-label="Group results"]', "author");
  await p.setViewportSize({ width: 390, height: 840 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const name = "reader" + Date.now();
  const key = await (await send("user", { name })).json();
  await send("logout", {});
  await send("login", { name, key });
  assert.deepEqual(await get("analytics"), { rows: [], ids: [] });
  await send("logout", {});
  await login();
  await send("user", { name, remove: true });
  console.log("Analytics checks passed");
} finally {
  await b.close();
}
