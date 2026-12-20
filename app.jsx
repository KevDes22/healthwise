import { Views, Analytics } from "./Analytics.jsx";
import React, { useState as state } from "react";
import { createRoot } from "react-dom/client";
import {
  HeartPulse,
  Search,
  Mail,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Brain,
  Apple,
  Dumbbell,
  MoonStar,
  Heart,
  Activity,
  Venus,
  Mars,
  Baby,
  Menu,
  X,
  Clock3,
  Bookmark,
  Stethoscope,
  Sun,
  Share2,
} from "lucide-react";
import { marked } from "marked";
import clean from "dompurify";
import "./style.css";
const api = async (action, x) => {
  const r = await fetch(
    "/api/" + action,
    x
      ? {
          method: "POST",
          headers:
            x instanceof File ? {} : { "Content-Type": "application/json" },
          body: x instanceof File ? x : JSON.stringify(x),
        }
      : {},
  );
  if (!r.ok) {
    alert("Request failed. Check your access and input.");
    throw Error(action);
  }
  return r.json();
};
const form = (f) => (e) => {
  e.preventDefault();
  f(Object.fromEntries(new FormData(e.target)));
};
const go = () => location.reload();
const offline = !!window.demo;
function route() {
  const url = offline
    ? new URL(location.hash.slice(1) || "/", "https://example.org")
    : location;
  const path = url.pathname.slice(1),
    query = new URLSearchParams(url.search);
  return { path, topic: query.get("topic"), term: query.get("q") };
}
const link = (t) => "/blog?topic=" + encodeURIComponent(t);
const href = (x) =>
  "/" +
  (x.type === "Condition" ? "conditions" : "blog") +
  "/" +
  x.id +
  "-" +
  x.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const time = (x) =>
  Math.max(1, Math.ceil(x.body.split(/\s+/).length / 210)) + " min read";
const icons = [
  Stethoscope,
  Brain,
  Apple,
  Dumbbell,
  MoonStar,
  HeartPulse,
  Venus,
  Mars,
  Baby,
  Activity,
];
const pages = {
  about: [
    "About HealthWise",
    "We publish practical guides to everyday health, from understanding symptoms to building sustainable routines. This management edition contains sample material awaiting clinical review.",
  ],
  authors: [
    "Our authors",
    "HealthWise Editorial Team prepares the starter guides. Individual contributors are credited on published articles.",
  ],
  policy: [
    "Editorial policy",
    "Bloggers submit drafts to editors. Editors should check sources, seek qualified medical review and verify warning signs before release. Send corrections through Contact.",
  ],
  privacy: [
    "Privacy",
    "Saved articles stay on this device. We store contact messages and newsletter requests in our database. Request removal through Contact. We measure article views, active time and reading progress with temporary per-article tokens in tab storage and a daily date on this device. We keep aggregate statistics and skip measurement when Global Privacy Control or Do Not Track is enabled. Staff sessions use an eight-hour cookie.",
  ],
  terms: [
    "Terms and medical disclaimer",
    "For general education only. Consult a qualified professional for individual advice. In an emergency call your local emergency number.",
  ],
  faq: [
    "Frequently asked questions",
    "How do I save a story? Tap the bookmark on its image and open Saved from the header. Can I request a diagnosis? We do not provide individual consultations.",
  ],
};
function App({ data }) {
  const {
    settings: { name, topics },
    posts,
    user,
  } = data;
  const { path, topic, term } = route();
  const [popup, set] = state(""),
    [i, slide] = state(0),
    [saved, save] = state(JSON.parse(localStorage.saved || "[]")),
    [limit, more] = state(9);
  if (offline && path === "admin")
    return (
      <article>
        <h2>Staff dashboard</h2>Start the full project to sign in and manage
        content.<a href="/">Back home</a>
      </article>
    );
  if (path === "admin") return <Admin {...data} />;
  const list = posts.filter(
    (x) =>
      x.status === "Published" &&
      (!x.schedule || Date.parse(x.schedule) <= Date.now()),
  );
  const current = list.find((x) => path.split("/")[1]?.split("-")[0] === x.id);
  const articles = list.filter((x) => x.type === "Article"),
    featured = articles.filter((x) => x.featured),
    slides = featured.length ? featured : articles.slice(0, 3),
    hero = slides[i];
  const mark = (x) => (
    <button
      aria-label="Save article"
      className="circle"
      onClick={() => {
        const next = saved.includes(x.id)
          ? saved.filter((v) => v !== x.id)
          : [...saved, x.id];
        localStorage.saved = JSON.stringify(next);
        save(next);
      }}
    >
      <Bookmark
        size={19}
        fill={saved.includes(x.id) ? "currentColor" : "none"}
      />
    </button>
  );
  const cards = (arr) => (
    <div className="grid">
      {arr.map((x) => (
        <div className="card" key={x.id}>
          <a href={href(x)}>
            <img src={x.image || "/0.webp"} />
            <small>{x.topic}</small>
            <h3>{x.title}</h3>
            <span>
              <Clock3 size={15} /> {time(x)}
              <Views post={x} />
            </span>
          </a>
          {mark(x)}
        </div>
      ))}
    </div>
  );
  const tiles = (all = false) => (
    <div className="tiles">
      {topics.slice(0, all ? undefined : 6).map((t, j) => {
        const Icon = icons[j] || Heart;
        return (
          <a key={t} href={link(t)}>
            <b>
              <Icon size={29} strokeWidth={1.7} />
            </b>
            {t}
          </a>
        );
      })}
    </div>
  );
  const section = (title, url, label) => (
    <div className="row heading">
      <h2>{title}</h2>
      <a href={url}>
        {label} <ArrowRight size={17} />
      </a>
    </div>
  );
  const results = list.filter((x) =>
    term != null
      ? [x.title, x.topic, x.summary, x.body]
          .join(" ")
          .toLowerCase()
          .includes(term.toLowerCase())
      : topic
        ? x.topic === topic
        : path === "saved"
          ? saved.includes(x.id)
          : path === "conditions"
            ? x.type === "Condition"
            : x.type === "Article",
  );
  const nav = (
    <nav>
      <a href="/" className={!path ? "active" : ""}>
        Home
      </a>
      <button onClick={() => set("Health topics")}>
        Health Topics <ChevronDown size={15} />
      </button>
      <a href="/conditions">Conditions</a>
      <a href="/blog">Blog</a>
      <a href="/about">About</a>
    </nav>
  );
  const contact = (title) => (
    <form
      onSubmit={form(async (x) => {
        if (offline) return alert("Offline preview. No data sent.");
        await api("message", x);
        set("Thank you");
      })}
    >
      <p>
        {title === "Subscribe"
          ? "Sign up for future HealthWise updates."
          : "For editorial enquiries only. Please leave out personal health details."}
      </p>
      <input required type="email" name="email" placeholder="Email address" />
      {title === "Contact" && (
        <textarea required name="message" placeholder="Your message" />
      )}
      <button className="btn">
        {title === "Contact" ? "Send" : "Subscribe"}
      </button>
    </form>
  );
  return (
    <>
      <header className="row">
        <a href="/" className="logo">
          <HeartPulse size={36} strokeWidth={2.4} />
          {name}
        </a>
        {nav}
        <div className="tools">
          <button aria-label="Search" onClick={() => set("Search")}>
            <Search />
          </button>
          <a aria-label="Saved" href="/saved">
            <Bookmark size={21} />
          </a>
          <button className="btn" onClick={() => set("Subscribe")}>
            <Mail size={17} />
            Subscribe
          </button>
          <button className="mobile" onClick={() => set("Menu")}>
            <Menu />
          </button>
        </div>
      </header>
      <main>
        {!path ? (
          <>
            {hero && (
              <section
                key={hero.id}
                style={{ "--photo": 'url("' + hero.image + '")' }}
              >
                <small>
                  <Sun size={18} /> Featured story
                </small>
                <h1>
                  {hero.title === "Small habits for a healthier life" ? (
                    <>
                      Small habits for a<br />
                      <em>healthier life</em>
                    </>
                  ) : (
                    hero.title
                  )}
                </h1>
                <p>{hero.summary}</p>
                <a className="btn" href={href(hero)}>
                  Read article <ArrowRight size={19} />
                </a>
                <div className="row controls">
                  <div>
                    {slides.map((x, j) => (
                      <button
                        key={j}
                        aria-label={"Slide " + (j + 1)}
                        className={i === j ? "on" : ""}
                        onClick={() => slide(j)}
                      />
                    ))}
                  </div>
                  <div>
                    {[ArrowLeft, ArrowRight].map((I, j) => (
                      <button
                        key={j}
                        className="circle"
                        aria-label={j ? "Next" : "Previous"}
                        onClick={() =>
                          slide(
                            (i + (j ? 1 : -1) + slides.length) % slides.length,
                          )
                        }
                      >
                        <I size={20} />
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}
            {section("Explore by topic", "/topics", "All topics")}
            {tiles()}
            {section("Latest articles", "/blog", "View all articles")}
            {cards(articles.filter((x) => x !== hero).slice(0, 6))}
            {section("Common conditions", "/conditions", "All conditions")}
            {cards(list.filter((x) => x.type === "Condition").slice(0, 3))}
          </>
        ) : current ? (
          <>
            <article>
              <small>{current.topic}</small>
              <h2>{current.title}</h2>
              {current.author} · {current.date} · {time(current)}
              <Views
                post={current}
                track={!user && !offline && path.startsWith("blog/")}
              />{" "}
              {mark(current)}{" "}
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(location.href)
                    .then(() => alert("Link copied"))
                }
              >
                <Share2 size={18} /> Copy link
              </button>
              <img src={current.image} />
              <p>{current.summary}</p>
              <div id="story">
                <Body x={current} />
              </div>
              {/^https:\/\//.test(current.source) && (
                <a href={current.source}>Further reading ↗</a>
              )}
              <p>
                Review edition · No clinical review recorded. Consult a
                qualified clinician for personal advice.
              </p>
            </article>
            <h2>Keep reading</h2>
            {cards(
              list
                .filter((x) => x !== current)
                .sort(
                  (a, b) =>
                    (b.topic === current.topic) - (a.topic === current.topic),
                )
                .slice(0, 3),
            )}
          </>
        ) : pages[path] ? (
          <article>
            <h2>{pages[path][0]}</h2>
            <p>{pages[path][1]}</p>
          </article>
        ) : path === "topics" ? (
          <>
            <h2>Health topics</h2>
            {tiles(true)}
          </>
        ) : (
          <>
            <h2>
              {term != null
                ? "Search results for “" + term + "”"
                : topic ||
                  {
                    saved: "Saved articles",
                    conditions: "Health conditions",
                    blog: "The HealthWise blog",
                  }[path] ||
                  "Page unavailable"}
            </h2>
            {path === "blog" && (
              <select
                value={topic || ""}
                onChange={(e) =>
                  (location.href = offline
                    ? "#" + (e.target.value ? link(e.target.value) : "/blog")
                    : e.target.value
                      ? link(e.target.value)
                      : "/blog")
                }
              >
                <option value="">All topics</option>
                {topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
            {!results.length && (
              <p>
                No articles here yet. <a href="/blog">Explore the blog →</a>
              </p>
            )}
            {cards(results.slice(0, limit))}
            {results.length > limit && (
              <button className="btn" onClick={() => more(limit + 9)}>
                Load more
              </button>
            )}
          </>
        )}
      </main>
      <footer>
        {Object.entries(pages).map(([k, [t]]) => (
          <a key={k} href={"/" + k}>
            {t}
          </a>
        ))}
        <button onClick={() => set("Contact")}>Contact</button>
        <button onClick={() => set("Subscribe")}>Subscribe</button>
        <a href="/admin">Staff login</a>
        <p>
          © HealthWise · Management review edition · Educational content
          awaiting medical review.
        </p>
      </footer>
      {popup && (
        <dialog open onKeyDown={(e) => e.key === "Escape" && set("")}>
          <button autoFocus style={{ float: "right" }} onClick={() => set("")}>
            <X />
          </button>
          <h2>{popup}</h2>
          {popup === "Menu" ? (
            nav
          ) : popup === "Health topics" ? (
            tiles(true)
          ) : popup === "Search" ? (
            <form action="/blog">
              <input
                autoFocus
                required
                name="q"
                placeholder="Search articles and conditions"
              />
              <button className="btn">Search</button>
            </form>
          ) : popup === "Thank you" ? (
            "Your request has been received."
          ) : (
            contact(popup)
          )}
        </dialog>
      )}
    </>
  );
}
function Body({ x }) {
  return (
    <div
      dangerouslySetInnerHTML={{
        __html: clean.sanitize(marked.parse(x.body), {
          ALLOWED_TAGS: [
            "p",
            "strong",
            "em",
            "ul",
            "ol",
            "li",
            "h2",
            "h3",
            "a",
            "blockquote",
            "br",
          ],
          ALLOWED_ATTR: ["href"],
        }),
      }}
    />
  );
}
function Admin({ user, posts, users, messages, settings }) {
  const [x, edit] = state(null),
    [tab, open] = state("Dashboard"),
    [preview, show] = state(false);
  if (!user)
    return (
      <article>
        <a href="/">← HealthWise</a>
        <h2>Staff login</h2>
        <form
          onSubmit={form(async (v) => {
            await api("login", v);
            go();
          })}
        >
          <input name="name" placeholder="Username" required />
          <input name="key" placeholder="Access key" type="password" required />
          <button className="btn">Sign in</button>
        </form>
      </article>
    );
  const admin = user.role === "Admin",
    editor = user.role !== "Blogger",
    field = (k) => ({
      value: x[k] || "",
      onChange: (e) => edit({ ...x, [k]: e.target.value }),
    });
  const save = async (status) => {
    if (!x.title.trim() || !x.body.trim()) return alert("Add a title and body");
    await api("save", { ...x, status });
    go();
  };
  const tabs = [
    "Dashboard",
    "Analytics",
    "Articles",
    "Conditions",
    "Pending",
    "Media",
    ...(admin ? ["Users", "Settings", "Inbox"] : []),
  ];
  return (
    <main className="admin">
      <aside>
        <a href="/">← HealthWise</a>
        <p>
          {user.name} · {user.role}
        </p>
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => {
              open(t);
              edit(null);
              show(false);
            }}
          >
            {t}
          </button>
        ))}
        <button onClick={() => api("logout", {}).then(go)}>Sign out</button>
      </aside>
      <div>
        {x ? (
          <>
            <h2>{preview ? "Preview" : "Edit content"}</h2>
            <button className="btn" onClick={() => show(!preview)}>
              {preview ? "Back to editor" : "Preview"}
            </button>
            {preview ? (
              <article>
                <h2>{x.title}</h2>
                <img src={x.image} />
                {x.summary}
                <Body x={x} />
              </article>
            ) : (
              <>
                <input placeholder="Title" {...field("title")} />
                <select {...field("type")}>
                  <option>Article</option>
                  <option>Condition</option>
                </select>
                <select {...field("topic")}>
                  {settings.topics.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <input placeholder="Summary" {...field("summary")} />
                <label>
                  Cover image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      if (file) {
                        const image = await api("upload", file);
                        edit((v) => ({ ...v, image }));
                      }
                    }}
                  />
                </label>
                <input {...field("image")} />
                {[
                  "## Heading",
                  "**Bold**",
                  "*Italic*",
                  "- List",
                  "[Link](https://)",
                ].map((t) => (
                  <button
                    key={t}
                    onClick={() => edit({ ...x, body: x.body + "\n\n" + t })}
                  >
                    {t}　
                  </button>
                ))}
                <textarea
                  style={{ height: 280 }}
                  placeholder="Article body (Markdown)"
                  {...field("body")}
                />
                <input
                  placeholder="Reference URL (https)"
                  {...field("source")}
                />
                {editor && (
                  <>
                    <input placeholder="Author" {...field("author")} />
                    <label>
                      <input
                        type="checkbox"
                        checked={!!x.featured}
                        onChange={(e) =>
                          edit({ ...x, featured: e.target.checked })
                        }
                      />{" "}
                      Featured
                    </label>
                    <p>Optional publication time (UTC)</p>
                    <input type="datetime-local" {...field("schedule")} />
                  </>
                )}
                <button className="btn" onClick={() => save("Draft")}>
                  Save draft
                </button>{" "}
                <button className="btn" onClick={() => save("Pending")}>
                  Submit for review
                </button>{" "}
                {editor && (
                  <>
                    <button className="btn" onClick={() => save("Published")}>
                      Publish
                    </button>{" "}
                    <button onClick={() => save("Archived")}>Archive</button>{" "}
                    <button
                      onClick={() =>
                        confirm("Delete permanently?") && save("Deleted")
                      }
                    >
                      Delete
                    </button>
                  </>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <h2>{tab}</h2>
            {tab === "Analytics" ? (
              <Analytics posts={posts} admin={admin} />
            ) : tab === "Users" ? (
              <>
                <form
                  onSubmit={form(async (v) => {
                    const key = await api("user", v);
                    prompt("Copy this private login key now", key);
                    go();
                  })}
                >
                  <input name="name" required placeholder="Username" />
                  <select name="role">
                    <option>Blogger</option>
                    <option>Editor</option>
                  </select>
                  <button className="btn">Create or reset account</button>
                </form>
                {users.map((u) => (
                  <p key={u.name}>
                    {u.name} · {u.role}{" "}
                    <button
                      onClick={() =>
                        confirm("Remove account?") &&
                        api("user", { ...u, remove: true }).then(go)
                      }
                    >
                      Remove
                    </button>
                  </p>
                ))}
              </>
            ) : tab === "Settings" ? (
              <form
                onSubmit={form((v) =>
                  api("settings", {
                    name: v.name,
                    topics: v.topics
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean),
                  }).then(go),
                )}
              >
                Site name
                <input name="name" defaultValue={settings.name} required />
                Topics (comma separated)
                <textarea
                  name="topics"
                  defaultValue={settings.topics.join(", ")}
                />
                <button className="btn">Save</button>
              </form>
            ) : tab === "Inbox" ? (
              messages.map((m) => <p key={m.id}>{m.message}</p>)
            ) : tab === "Media" ? (
              <div className="grid">
                {[...new Set(posts.map((x) => x.image))].map((src) => (
                  <button key={src} onClick={() => prompt("Cover path", src)}>
                    <img width="100%" src={src} />
                  </button>
                ))}
              </div>
            ) : (
              <>
                <p>
                  {["Published", "Draft", "Pending"]
                    .map(
                      (s) =>
                        s + " " + posts.filter((x) => x.status === s).length,
                    )
                    .join("   ·   ")}
                </p>
                <button
                  className="btn"
                  onClick={() =>
                    edit({
                      id: "post" + crypto.randomUUID().replaceAll("-", ""),
                      type: tab === "Conditions" ? "Condition" : "Article",
                      topic: settings.topics[0],
                      title: "",
                      body: "",
                      image: "/0.webp",
                    })
                  }
                >
                  + New {tab === "Conditions" ? "condition" : "article"}
                </button>
                {posts
                  .filter(
                    (x) =>
                      tab === "Dashboard" ||
                      tab === x.type + "s" ||
                      tab === x.status,
                  )
                  .map((v) => (
                    <button
                      className="entry row"
                      key={v.id}
                      disabled={
                        !editor &&
                        (v.author !== user.name || v.status === "Published")
                      }
                      onClick={() => edit(v)}
                    >
                      {v.title}
                      <small>
                        {Date.parse(v.schedule) > Date.now() &&
                        v.status === "Published"
                          ? "Scheduled"
                          : v.status}
                      </small>
                    </button>
                  ))}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
const root = createRoot(document.getElementById("root"));
if (offline) {
  const render = () => {
    root.render(<App key={location.hash} data={window.demo} />);
    scrollTo(0, 0);
  };
  window.onhashchange = render;
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a")?.getAttribute("href");
    if (a?.startsWith("/")) {
      e.preventDefault();
      location.hash = a;
    }
  });
  document.addEventListener("submit", (e) => {
    if (e.target.name === undefined) return;
    if (e.target.getAttribute("action")) {
      e.preventDefault();
      location.hash = "/blog?" + new URLSearchParams(new FormData(e.target));
    }
  });
  render();
} else api("site").then((data) => root.render(<App data={data} />));
