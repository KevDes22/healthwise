# HealthWise management review

## Local setup

Use Node 24, npm and OpenSSL. Run in the project directory on a fresh checkout.

```sh
npm ci
umask 077
echo ADMIN_KEY=$(openssl rand -hex 32) > .dev.vars
npm run dev
```

Visit http://localhost:8787 and /admin. Sign in as admin with the value after ADMIN_KEY= in .dev.vars. Keep that file private. Local Workers uses local D1 and Workers KV. Use npm test with the local server running and Chromium at /usr/bin/chromium. The test creates a temporary user and story and removes them on success. Run node preview.mjs after npm run build to export a read-only snapshot of the sample library in the parent directory.

## Staff guide

Under Users, create a Blogger or Editor and securely share the generated key once. Resetting a username invalidates previous keys and sessions. Do not reuse usernames. Bloggers create articles, add a cover (JPEG, PNG or WebP up to 5 MB), write Markdown, preview and submit. Editors and admins check Pending, verify citations and obtain clinical approval outside this app. Save as draft to return for revisions. Publish immediately or specify UTC time. Scheduled items become visible on the first public request after that time. Changing a published item to draft or archived removes it from public view. Delete hides the item with a database tombstone. Media lists used covers. Settings changes the name and topics. Inbox holds contact messages and signup requests, without email delivery.

## Cloudflare

Use a private GitHub repository. Never commit .dev.vars or an API token. Authenticate Wrangler with your Cloudflare account. Wrangler can provision the MEDIA KV namespace during deployment. If pre-creating a namespace, set its id in kv_namespaces before deploying. Newly uploaded covers can take a minute or longer to appear in other regions.

```sh
npx wrangler login
npx wrangler d1 create healthwise
```

Verify the configured database_id in wrangler.jsonc with the returned ID. For management review restrict access through Cloudflare Access on a protected hostname and disable public workers.dev routes before exposing review content. robots.txt discourages indexing but does not secure a site.

```sh
npm run build
npx wrangler d1 execute healthwise --remote --file schema.sql
npx wrangler secret put ADMIN_KEY
npx wrangler deploy
```

Use a new random 32-byte production key. For automatic deployment connect the GitHub repository in Workers Builds, select main, use npm run build and npx wrangler deploy. Test guest and staff access on the target domain. Export D1 with wrangler d1 export healthwise --remote --output=/secure/path/backup.sql and back up KV separately before changes.

## Before public release

Replace or clinically verify the brief sample texts, bylines, example dates and NHS links. Check photo usage (photos.txt), privacy and regional medical requirements. Arrange independent security and accessibility testing. Add clinical sign-off records, audit logs, spam protection and data retention controls. Configure newsletter delivery and analytics if needed. Update robots.txt after approval.

## Cloudflare Pages with the existing data

Keep the Workers deployment available during cutover. In Workers & Pages choose Create application, then the Pages option and import KevDes22/healthwise from GitHub. Select main, framework None, root repository directory, build command `npm run build:pages`, output `dist`. Choose healthwise if available. The root wrangler.jsonc is for the original Worker. Pages uses the dashboard bindings and the advanced-mode _worker.js generated in dist.

In production Settings → Bindings, bind DB to the existing D1 database healthwise and MEDIA to the same KV namespace shown on the original Worker (healthwise-media). Under Variables and secrets add ADMIN_KEY as an encrypted runtime secret. Use the same private value for both deployments if you want the same login. Redeploy after binding changes. No schema import or data copy is needed. Keep production resources and secrets out of preview deployments. Until the bindings are configured the site may appear blank.

Verify /, /blog, /conditions, a direct article link and /admin on the assigned Pages URL. Sign in again and confirm a draft and image are visible from the original dashboard. Saved bookmarks are local to each hostname. Keep the original deployment until verification is complete. For local verification PAGES_TEST=1 npm test targets a local Pages server on port 8794 with a separate test D1 schema, KV and the development secret.

## Readership

Sign in at /admin and choose Analytics. Admin sees all authors. Other staff see only posts credited to their own username, so keep author names consistent. Figures use current article labels and omit deleted posts. Both deployments contribute if they share D1. No historical data is inferred. D1 creates reading_daily and reading_visit automatically on first use.

Views count foreground article opens in JavaScript, deduplicated within the same tab for 30 minutes. Daily visitors use one first-view marker per browser and hostname each UTC day. Article-specific random keys avoid a shared visitor identifier. Active time pauses in hidden or unfocused tabs and after one minute idle. Progress checkpoints at 15 seconds, every 30 seconds and on page exit are best effort. Reading time is capped at 30 minutes per visit. Refreshes reuse the highest checkpoint. D1 opportunistically clears visit keys older than one hour on subsequent traffic. Daily totals persist. These client reports can miss visits or be inflated. Monitor D1 usage as traffic grows.

Run node analytics-test.mjs against the isolated local Pages test setup above.
