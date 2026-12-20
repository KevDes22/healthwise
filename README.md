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
