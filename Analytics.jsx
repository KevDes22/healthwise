import React, { useState, useEffect } from "react";
import { Eye, RefreshCw } from "lucide-react";
import "./analytics.css";
const day = (t) => new Date(t).toISOString().slice(0, 10);
const number = (n) => n.toLocaleString("en-US");
export function Views({ post, track = false }) {
  const [views, set] = useState(post.views);
  useEffect(() => {
    if (
      !track ||
      post.type !== "Article" ||
      navigator.globalPrivacyControl ||
      navigator.doNotTrack === "1"
    )
      return;
    let timer,
      started = false,
      seconds = 0,
      end = false,
      last = 0,
      activity = 0,
      token;
    const active = () => {
      activity = Date.now();
    };
    const inputs = ["scroll", "pointerdown", "keydown", "pointermove"];
    function send(first = false) {
      last = seconds;
      const body = JSON.stringify({ id: post.id, token, seconds, end, first });
      const submit = () =>
        fetch("/api/read", {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body,
        });
      submit()
        .then((r) => (r.status >= 500 ? submit() : r), submit)
        .then((r) => (r.ok ? r.json() : {}))
        .then((x) => {
          if (Number.isFinite(x.views)) set(x.views);
        })
        .catch(() => {});
    }
    function start() {
      if (started || document.hidden) return;
      started = true;
      active();
      let first = false;
      const key = "hw.visit." + post.id;
      token = crypto.randomUUID();
      try {
        const old = JSON.parse(sessionStorage.getItem(key));
        if (old && Date.now() - old.at < 1800000) token = old.token;
        else
          sessionStorage.setItem(
            key,
            JSON.stringify({ token, at: Date.now() }),
          );
        const today = day(Date.now());
        first = localStorage.getItem("hw.day") !== today;
        localStorage.setItem("hw.day", today);
      } catch {}
      send(first);
      timer = setInterval(() => {
        if (
          document.hidden ||
          !document.hasFocus() ||
          Date.now() - activity > 60000 ||
          seconds >= 1800
        )
          return;
        seconds++;
        const rect = document.querySelector("#story")?.getBoundingClientRect();
        const reached =
          rect &&
          rect.height > 0 &&
          rect.top + rect.height * 0.9 <= innerHeight;
        const changed = !end && reached;
        if (reached) end = true;
        if (seconds === 5 || seconds % 30 === 0 || (changed && seconds >= 5))
          send();
      }, 1000);
    }
    function flush() {
      if (seconds > last) send();
    }
    function visible() {
      if (document.hidden) flush();
      else start();
    }
    inputs.forEach((k) => window.addEventListener(k, active));
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", start);
    window.addEventListener("pagehide", flush);
    start();
    return () => {
      clearInterval(timer);
      flush();
      inputs.forEach((k) => window.removeEventListener(k, active));
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", start);
      window.removeEventListener("pagehide", flush);
    };
  }, [post.id, track]);
  if (post.type !== "Article" || views == null) return null;
  return (
    <span className="reads">
      <Eye size={16} />
      {number(views)} {views === 1 ? "view" : "views"}
    </span>
  );
}

const sum = (rows, key = "views") =>
  rows.reduce((n, r) => n + (r[key] || 0), 0);
const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "—");
const duration = (s, v) => {
  if (!v) return "—";
  const t = Math.round(s / v);
  return Math.floor(t / 60) + "m " + (t % 60) + "s";
};
export function Analytics({ posts, admin }) {
  const [data, set] = useState(),
    [days, range] = useState(30),
    [by, group] = useState("title"),
    [sort, order] = useState("views"),
    [hover, point] = useState(null),
    [metric, measure] = useState("views");
  function refresh() {
    set(null);
    fetch("/api/analytics")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => set(false));
  }
  useEffect(() => {
    refresh();
  }, []);
  if (!data)
    return (
      <p>
        {data === false ? (
          <button onClick={refresh}>Couldn’t load analytics. Retry</button>
        ) : (
          "Loading readership…"
        )}
      </p>
    );
  const all = data.rows;
  const date = (n) => day(Date.now() - 86400000 * n);
  const since = (n) => all.filter((r) => r.day >= date(n - 1));
  const rows = since(days),
    views = sum(rows);
  const series = Array.from({ length: days }, (_, i) => {
    const d = date(days - 1 - i);
    return {
      day: d,
      n: sum(
        rows.filter((r) => r.day === d),
        metric,
      ),
    };
  });
  const high = Math.max(1, ...series.map((d) => d.n)),
    selected = series[hover] || series.at(-1);
  const groups = new Map();
  for (const x of posts.filter((x) => data.ids.includes(x.id))) {
    const relevant = rows.filter((r) => r.id === x.id);
    if (
      !relevant.length &&
      (x.status !== "Published" || Date.parse(x.schedule) > Date.now())
    )
      continue;
    const key = by === "title" ? x.id : x[by];
    if (!groups.has(key)) groups.set(key, { label: x[by], rows: [] });
    groups.get(key).rows.push(...relevant);
  }
  const ranked = [...groups.values()].sort((a, b) =>
    sort === "least"
      ? sum(a.rows) - sum(b.rows)
      : sum(b.rows, sort) - sum(a.rows, sort),
  );
  return (
    <div className="analytics">
      <div className="row">
        <p>{admin ? "All articles" : "Your articles"} · UTC</p>
        <button onClick={refresh}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      <div className="totals">
        {[
          ["Total views", sum(all)],
          ["Today", sum(since(1))],
          ["Last 7 days", sum(since(7))],
          ["Last 30 days", sum(since(30))],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{number(v)}</strong>
          </div>
        ))}
      </div>
      <div className="plot">
        <div className="row">
          <h3>Reading activity</h3>
          <select
            aria-label="Period"
            value={days}
            onChange={(e) => {
              range(+e.target.value);
              point(null);
            }}
          >
            {[1, 7, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Today" : "Last " + n + " days"}
              </option>
            ))}
          </select>
        </div>
        <div className="totals">
          {[
            ["Views", number(views)],
            ["Engaged", number(sum(rows, "engaged"))],
            ["Completion", pct(sum(rows, "completed"), views)],
            ["Avg. active time", duration(sum(rows, "seconds"), views)],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="row">
          <select
            value={metric}
            onChange={(e) => measure(e.target.value)}
            aria-label="Chart metric"
          >
            <option value="views">Views</option>
            <option value="engaged">Engaged reads</option>
            <option value="completed">Completed reads</option>
            {admin && <option value="audience">Est. daily visitors</option>}
          </select>
          <b aria-live="polite">
            {selected.day} · {number(selected.n)}
          </b>
        </div>
        <div className="bars" onMouseLeave={() => point(null)}>
          {series.map((d, i) => (
            <button
              key={d.day}
              aria-label={d.day + " " + d.n}
              onFocus={() => point(i)}
              onMouseEnter={() => point(i)}
              onClick={() => point(i)}
            >
              <i
                style={{
                  height: Math.max(2, (100 * d.n) / high) + "%",
                  opacity: d.n ? 1 : 0.25,
                }}
              />
            </button>
          ))}
        </div>
        <div className="row">
          <span>{series[0].day}</span>
          <span>Today</span>
        </div>
      </div>
      <div className="row">
        <select
          aria-label="Group results"
          value={by}
          onChange={(e) => group(e.target.value)}
        >
          <option value="title">Articles</option>
          <option value="topic">Categories</option>
          {admin && <option value="author">Authors</option>}
        </select>
        <select
          aria-label="Sort results"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option value="views">Most viewed</option>
          <option value="least">Least viewed</option>
          <option value="engaged">Most engaged</option>
          <option value="completed">Most completed</option>
        </select>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              {[
                "Name",
                "Views",
                "Engaged",
                "Completed",
                "Completion",
                "Avg. time",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ranked.map(({ label, rows: r }, i) => (
              <tr key={i}>
                <td>{label}</td>
                <td>{sum(r)}</td>
                <td>{sum(r, "engaged")}</td>
                <td>{sum(r, "completed")}</td>
                <td>{pct(sum(r, "completed"), sum(r))}</td>
                <td>{duration(sum(r, "seconds"), sum(r))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!ranked.length && <p>No published articles yet.</p>}
      <p>
        Tracking starts at deployment. Refreshes in the same tab within 30
        minutes count once. Staff sessions and common bots are excluded. Engaged
        reads reach 5 active seconds. Completed reads also reach 90% of the
        text. These are estimates of attention.
      </p>
      {admin && (
        <p>
          Estimated daily visitors count the first tracked article per browser
          each UTC day. Devices, privacy settings and cleared storage affect
          accuracy.
        </p>
      )}
    </div>
  );
}
