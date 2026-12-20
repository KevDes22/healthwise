import { ready, record } from "./readings.js";
import { seed, topics } from "./seed.js";
const digest = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
  ).join("-");
export default {
  async fetch(r, e) {
    const url = new URL(r.url),
      p = url.pathname,
      now = Date.now(),
      q = (s, ...a) => e.DB.prepare(s).bind(...a),
      all = async (s) => (await q(s).all()).results;
    const reply = (v, status = 200, cookie) =>
        Response.json(v, {
          status,
          headers: {
            "Cache-Control": "no-store",
            ...(cookie
              ? {
                  "Set-Cookie":
                    "sid=" +
                    cookie +
                    "; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age=28800",
                }
              : {}),
          },
        }),
      fail = () => reply("Access denied or invalid input", 403);
    if (p.startsWith("/media/")) {
      if (!/^\/media\/[0-9a-f-]{36}$/.test(p))
        return new Response(null, { status: 404 });
      const f = await e.MEDIA.getWithMetadata(p.slice(7), "stream");
      return f.value
        ? new Response(f.value, {
            headers: {
              "Content-Type": f.metadata.contentType,
              "Cache-Control": "public, max-age=86400, immutable",
              "X-Content-Type-Options": "nosniff",
              "Content-Security-Policy": "default-src 'none'; sandbox",
            },
          })
        : new Response(null, { status: 404 });
    }
    const article = p.match(/^\/(?:conditions|blog)\/(post[0-9a-f]+)-/);
    if (!p.startsWith("/api/") && !article && p !== "/sitemap.xml")
      return e.ASSETS.fetch(r);
    const sid =
      r.headers.get("cookie")?.match(/(?:^|; *)sid=([^;]+)/)?.[1] || "-";
    const user = await q(
      "select s.name,case when s.name='admin' then 'Admin' else u.role end role from sessions s left join users u on s.name=u.name where id=? and expires>?",
      sid,
      now,
    ).first();
    const admin = user?.role === "Admin",
      editor = admin || user?.role === "Editor";
    const data = async () =>
      Object.fromEntries(
        (await all("select * from data")).map((x) => [
          x.id,
          JSON.parse(x.json),
        ]),
      );
    if (
      (p === "/api/site" ||
        p === "/api/analytics" ||
        article ||
        p === "/sitemap.xml") &&
      r.method === "GET"
    ) {
      const { settings, ...items } = await data();
      const posts = Object.values({
        ...Object.fromEntries(seed.map((x) => [x.id, x])),
        ...items,
      })
        .filter(
          (x) =>
            x.status !== "Deleted" &&
            ((x.status === "Published" &&
              (!x.schedule || Date.parse(x.schedule) <= now)) ||
              editor ||
              (user && user.name === x.author)),
        )
        .sort((a, b) => b.date.localeCompare(a.date));
      const visible = posts.filter(
        (x) =>
          x.status === "Published" &&
          (!x.schedule || Date.parse(x.schedule) <= now),
      );
      if (p === "/sitemap.xml") {
        const links = [
          "",
          "blog",
          "conditions",
          "topics",
          "about",
          ...visible.map(
            (x) =>
              (x.type === "Condition" ? "conditions" : "blog") +
              "/" +
              x.id +
              "-" +
              x.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          ),
        ];
        return new Response(
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            links
              .map((l) => "<url><loc>" + url.origin + "/" + l + "</loc></url>")
              .join("") +
            "</urlset>",
          { headers: { "Content-Type": "application/xml" } },
        );
      }
      if (article) {
        const x = visible.find((x) => x.id === article[1]);
        if (!x) return new Response("Article unavailable", { status: 404 });
        const escape = (s) =>
          String(s || "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;");
        const html = await (await e.ASSETS.fetch(new URL("/", url))).text();
        return new Response(
          html
            .replace(
              /<title>.*?<\/title>/,
              () =>
                "<title>" +
                escape(x.title) +
                ' | HealthWise</title><meta name="description" content="' +
                escape(x.summary) +
                '"><meta property="og:title" content="' +
                escape(x.title) +
                '">',
            )
            .replace(
              '<div id="root">',
              () =>
                '<div id="root"><article><h1>' +
                escape(x.title) +
                "</h1><p>" +
                escape(x.summary) +
                "</p><p>" +
                escape(x.body) +
                "</p></article>",
            ),
          {
            headers: {
              "Content-Type": "text/html;charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        );
      }
      if (p === "/api/analytics") {
        if (!user?.role) return fail();
        const scoped = posts.filter(
          (x) => x.type === "Article" && (admin || x.author === user.name),
        );
        const ids = new Set(scoped.map((x) => x.id));
        const rows = await ready(e.DB, () =>
          all("select * from reading_daily"),
        );
        return reply({
          rows: rows
            .filter((row) => ids.has(row.id))
            .map(({ audience, ...row }) =>
              admin ? { ...row, audience } : row,
            ),
          ids: [...ids],
        });
      }
      try {
        const counts = await ready(e.DB, () =>
          all("select id,sum(views) as total from reading_daily group by id"),
        );
        const map = new Map(counts.map((x) => [x.id, x.total]));
        for (const post of posts)
          if (post.type === "Article") post.views = map.get(post.id) || 0;
      } catch {
        console.warn("Article counts unavailable");
      }
      return reply({
        user,
        posts,
        settings: settings || { topics, name: "HealthWise" },
        users: admin ? await all("select name,role from users") : [],
        messages: admin ? await all("select * from inbox") : [],
      });
    }
    if (r.method !== "POST" || r.headers.get("Origin") !== url.origin)
      return fail();
    if (p === "/api/upload" && user) {
      const type = r.headers.get("content-type");
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(type) ||
        !(
          Number(r.headers.get("content-length")) > 0 &&
          Number(r.headers.get("content-length")) <= 5000000
        )
      )
        return fail();
      const id = crypto.randomUUID();
      await e.MEDIA.put(id, r.body, { metadata: { contentType: type } });
      return reply("/media/" + id);
    }
    if (
      !r.headers.get("content-type")?.startsWith("application/json") ||
      Number(r.headers.get("content-length")) > 100000
    )
      return fail();
    const x = await r.json();
    if (p === "/api/read") {
      if (user || !/^post[a-f0-9]{1,40}$/.test(x?.id)) return fail();
      const stored = await q("select json from data where id=?", x.id).first();
      const post = stored
        ? JSON.parse(stored.json)
        : seed.find((v) => v.id === x.id);
      return record({ db: e.DB, q, now, r, x, post, reply, fail });
    }
    if (["/api/login", "/api/message"].includes(p)) {
      const ip =
        (r.headers.get("cf-connecting-ip") || "local") +
        p +
        Math.floor(now / 600000);
      if (
        (
          await q(
            "insert into attempts values (?,1) on conflict(ip) do update set n=n+1 returning n",
            ip,
          ).first()
        ).n > 15
      )
        return fail();
      if (p === "/api/message") {
        if (!/^\S+@\S+\.\S+$/.test(x.email)) return fail();
        await q(
          "insert into inbox values (?,?)",
          crypto.randomUUID(),
          x.email + " — " + (x.message || "Newsletter"),
        ).run();
        return reply(true);
      }
      if (
        !e.ADMIN_KEY ||
        !(x.name === "admin"
          ? x.key === e.ADMIN_KEY
          : await q(
              "select name from users where name=? and hash=?",
              x.name,
              await digest(x.key),
            ).first())
      )
        return fail();
      const id = crypto.randomUUID();
      await q(
        "insert into sessions values (?,?,?)",
        id,
        x.name,
        now + 28800000,
      ).run();
      return reply(true, 200, id);
    }
    if (!user) return fail();
    if (p === "/api/logout") {
      await q("delete from sessions where id=?", sid).run();
      return reply(true, 200, "");
    }
    if (
      admin &&
      p === "/api/user" &&
      /^[a-zA-Z0-9 _-]{2,40}$/.test(x.name) &&
      x.name !== "admin" &&
      x.name !== "HealthWise Editorial Team"
    ) {
      await q("delete from sessions where name=?", x.name).run();
      if (x.remove) {
        await q("delete from users where name=?", x.name).run();
        return reply(true);
      }
      const key = crypto.randomUUID();
      await q(
        "insert or replace into users values(?,?,?)",
        x.name,
        x.role === "Editor" ? "Editor" : "Blogger",
        await digest(key),
      ).run();
      return reply(key);
    }
    if (p === "/api/settings" && admin && x.topics?.length) {
      x.id = "settings";
    } else if (
      p === "/api/save" &&
      /^post[0-9a-f-]+$/.test(x.id) &&
      x.title?.trim() &&
      typeof x.body === "string"
    ) {
      const old = (await data())[x.id] || seed.find((y) => y.id === x.id);
      if (
        !editor &&
        ((old && (old.author !== user.name || old.status === "Published")) ||
          !["Draft", "Pending"].includes(x.status) ||
          x.featured)
      )
        return fail();
      delete x.views;
      if (!editor || !x.author) x.author = user.name;
      x.date = new Date().toISOString().slice(0, 10);
    } else return fail();
    await q(
      "insert or replace into data values (?,?)",
      x.id,
      JSON.stringify(x),
    ).run();
    return reply(true);
  },
};
