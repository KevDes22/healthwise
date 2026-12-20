// Only the short-lived deduplication table contains random visit keys.
// Separate browser-local daily markers supply aggregate audience estimates.
const ddl = [
  "CREATE TABLE IF NOT EXISTS reading_daily (id TEXT, day TEXT, views INTEGER, engaged INTEGER, completed INTEGER, seconds INTEGER, audience INTEGER, PRIMARY KEY(id,day))",
  "CREATE TABLE IF NOT EXISTS reading_visit (token TEXT PRIMARY KEY,id TEXT,day TEXT,started INTEGER,seconds INTEGER,completed INTEGER)",
  "CREATE INDEX IF NOT EXISTS visit_age ON reading_visit(started)",
];
export async function ready(db, work) {
  try {
    return await work();
  } catch (err) {
    if (!/no such table: reading_/.test(String(err))) throw err;
    await db.batch(ddl.map((sql) => db.prepare(sql)));
    return work();
  }
}
export async function record({ db, q, now, r, x, post, reply, fail }) {
  const token = x.token;
  if (
    !post ||
    post.type !== "Article" ||
    post.status !== "Published" ||
    (post.schedule && !(Date.parse(post.schedule) <= now)) ||
    typeof token !== "string" ||
    !/^\w{8}-[a-f0-9-]{27}$/.test(token) ||
    !Number.isInteger(x.seconds) ||
    x.seconds < 0 ||
    x.seconds > 1800
  )
    return fail();
  if (
    /bot|crawler|spider|preview|slurp|headlesschrome/i.test(
      r.headers.get("user-agent") || "",
    ) ||
    r.headers.get("sec-gpc") === "1" ||
    r.headers.get("dnt") === "1"
  )
    return reply({});
  const id = post.id,
    day = new Date(now).toISOString().slice(0, 10);
  const batch = [];
  if (x.seconds === 0) {
    // Test the visit key before inserting it within one atomic D1 batch.
    batch.push(
      q(
        `INSERT INTO reading_daily SELECT ?,?,1,0,0,0,?
          WHERE NOT EXISTS (SELECT 1 FROM reading_visit WHERE token=?)
          ON CONFLICT(id,day) DO UPDATE SET views=views+1,audience=audience+excluded.audience`,
        id,
        day,
        Number(x.first === true),
        token,
      ),
      q(
        "INSERT OR IGNORE INTO reading_visit VALUES(?,?,?,?,0,0)",
        token,
        id,
        day,
        now,
      ),
    );
    if (Math.random() < 0.05)
      batch.push(
        q("DELETE FROM reading_visit WHERE started < ?", now - 3600000),
      );
  } else {
    const s = x.seconds,
      c = Number(s >= 5 && x.end === true);
    batch.push(
      q(
        `UPDATE reading_daily SET
 engaged=engaged+(v.seconds<5 AND ?>=5),
 completed=reading_daily.completed+(v.completed=0 AND ?=1),
 seconds=reading_daily.seconds+?-v.seconds
 FROM reading_visit v WHERE v.token=? AND v.id=? AND reading_daily.id=v.id AND reading_daily.day=v.day AND v.seconds<=? AND v.started<=? AND v.started>=?`,
        s,
        c,
        s,
        token,
        id,
        s,
        now - s * 1000 + 2000,
        now - 3600000,
      ),
      q(
        "UPDATE reading_visit SET seconds=?,completed=max(completed,?) WHERE token=? AND id=? AND seconds<=? AND started<=? AND started>=?",
        s,
        c,
        token,
        id,
        s,
        now - s * 1000 + 2000,
        now - 3600000,
      ),
    );
  }
  if (!x.seconds)
    batch.push(
      q("SELECT sum(views) AS views FROM reading_daily WHERE id=?", id),
    );
  const result = await ready(db, () => db.batch(batch));
  return reply(x.seconds ? {} : result.at(-1).results[0]);
}
