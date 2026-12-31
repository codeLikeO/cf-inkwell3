# CF-Inkwell

A private writing app built on Cloudflare Workers + D1. Write in your browser, manage chapters, and preview your manuscript as a book.

[简体中文](README.md) | **English**

[Deployment](#deployment) · [Account setup](#account-setup) · [Updates and backups](#updates-and-backups) · [Run locally](#run-locally) · [FAQ](#faq)

## Features

- **Bookshelf**: Manage covers, titles, authors, and descriptions in card or list view.
- **Chapter editor**: Three-panel desktop proofing, mobile editing, autosave, chapter status, and revision history.
- **Revision history**: Save chapter snapshots, compare versions, and restore earlier drafts.
- **Book preview**: Two-page proofs and draggable page turns on desktop; single-page reading on phones.
- **Private library**: One configured account, with manuscripts stored in Cloudflare D1.
- **Preferences**: Chinese and English interfaces; Material You tonal colors follow the system by default, with a manual light/dark override.

## Deployment

The first three options only require Cloudflare and GitHub accounts. **You do not need to install Node.js or npm on your computer.** Choose one option.

### Option 1: Deploy to Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/codeLikeO/CF-Inkwell)

1. Click the button, authorize Cloudflare, and create a repository in your GitHub account.
2. Follow the prompts to configure the Worker, D1 database, and three [login Secrets](#account-setup).
3. Confirm the build command is `npm run build` and the deploy command is `npm run deploy`, then deploy.

Cloudflare provisions and binds D1 automatically; the deploy command initializes its tables. Open the Worker URL to sign in. The button requires this project's code to be present in the linked public repository.

### Option 2: Connect GitHub in the Cloudflare dashboard

1. [Fork this repository](https://github.com/codeLikeO/CF-Inkwell/fork).
2. In Cloudflare, open **Storage & databases → D1** and create a database, for example `cf-inkwell`. Copy its ID, edit `wrangler.jsonc` on GitHub, and replace the all-zero `d1_databases[0].database_id`. Keep the binding named `DB`.
3. Open **Workers & Pages → Create application → Import a Git repository**, select your repository, and enter:

| Setting | Value |
| --- | --- |
| Worker name | `cf-inkwell`, matching `name` in `wrangler.jsonc` |
| Root directory | Project root |
| Build command | `npm run build` |
| Deploy command | `npm run deploy` |

4. The build API token needs D1 edit permission. Under **My Profile → API Tokens**, edit the corresponding Workers Builds token and add **Account → D1 → Edit**.
5. Deploy, then add the three Secrets to the Worker as described in [account setup](#account-setup).

Cloudflare installs dependencies, builds, and applies database migrations. Future repository updates deploy automatically. See [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) for platform settings.

### Option 3: GitHub Actions

1. Fork this repository and create a D1 database in Cloudflare.
2. Create a Cloudflare API token using the **Edit Cloudflare Workers** template. Add **Account → D1 → Edit** and scope it to your account.
3. In your GitHub repository, open **Settings → Secrets and variables → Actions** and add:

| Secret | Value |
| --- | --- |
| `CF_API_TOKEN` | The deployment token created above |
| `CF_ACCOUNT_ID` | Your Cloudflare account ID |
| `D1_DATABASE_ID` | Your D1 database ID |

4. Enable workflows in **Actions**, select **Deploy to Cloudflare Workers → Run workflow**, and choose the repository's default branch (usually `main`).
5. After the first deployment, configure the [login Secrets](#account-setup) on the Cloudflare Worker.

The workflow fills in the database ID, builds, migrates, and deploys. Code pushes to the default branch deploy automatically; Markdown-only changes are skipped. The three GitHub Secrets authorize deployment; login credentials remain in the CF Worker's Secrets.

### Option 4: Local command line

<details>
<summary>For users who prefer the terminal</summary>

Only this option requires Node.js 22+ and npm on your computer. Download the source and run in the project directory:

```bash
npm ci
npx wrangler login
npx wrangler d1 create cf-inkwell
```

Copy the database ID into `d1_databases[0].database_id` in `wrangler.jsonc`, then run:

```bash
npm run cf:deploy
```

This command builds, initializes the database, and deploys. Configure the login Secrets below in the Cloudflare dashboard afterwards.

</details>

## Account setup

Open **Workers & Pages → cf-inkwell → Settings → Variables and Secrets**. Add these variables, select **Secret** for each, then save and deploy:

| Variable | Value |
| --- | --- |
| `ADMIN_USERNAME` | Your chosen username, up to 200 characters |
| `ADMIN_PASSWORD` | Your chosen password, 16–1024 characters |
| `SESSION_SECRET` | A random session key of at least 32 characters; a password manager can generate it |

These are **Worker runtime Secrets** read by the server. Keep them out of build variables and source code. There are no default credentials.

Open the Worker's `workers.dev` URL to sign in. You can add a custom domain under **Domains & Routes**. Changing any login Secret invalidates existing sessions.

Terminal users can also set each value with `npx wrangler secret put VARIABLE_NAME` and generate a random session key with `openssl rand -hex 32`.

## Start writing

1. Click “New book” on the bookshelf and fill in the book details.
2. Open the book, add chapters, and start writing. Changes save automatically.
3. Use the proof view to check layout and page turns, and revision history to compare or restore drafts.

The editor adapts to phone screens. On other devices, reopen or refresh the library to load cloud manuscripts.

## Updates and backups

Back up D1 before updating. For Cloudflare or GitHub Actions deployments, update your repository to trigger deployment. For local deployment, run `npm ci` and `npm run cf:deploy`. Deployment applies pending database migrations and retains existing books. Use one automatic deployment method per instance.

<details>
<summary>Backup and recovery</summary>

With Wrangler installed and authenticated, export the database. Use a different filename for each backup:

```bash
npx wrangler d1 export DB --remote --output=cf-inkwell-backup.sql
```

Backups contain private manuscripts and session records; store them privately. To restore, create a new database and import the backup:

```bash
npx wrangler d1 create cf-inkwell-restored
npx wrangler d1 execute cf-inkwell-restored --remote --file=cf-inkwell-backup.sql
```

Update the database name and ID in `wrangler.jsonc`; for GitHub Actions, also update `D1_DATABASE_ID`. Redeploy and change `SESSION_SECRET` to invalidate old sessions.

You can also restore through [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) in the Cloudflare D1 dashboard. Back up current data before rolling back.

</details>

## Data and access

Local browser manuscripts and cloud D1 data are separate. Automatic migration and import are not available yet. If a save fails or conflicts, download the current manuscripts as JSON to preserve unsynced work.

| Item | Current limit |
| --- | --- |
| Library | Limited by D1 database capacity (500 MB on the free plan) |
| Single chapter | 256 KB of text |
| Chapter snapshots | Up to 20 per chapter, 1 MB in total |
| Book size | 20 MB including text and snapshots |
| Save request | 1 MB |
| New book | 2 MB request body, up to 50 chapters |

<details>
<summary>Login protection and Cloudflare free allowances</summary>

- The Worker validates login and data access. D1 stores session-token hashes; account credentials remain in Worker Secrets. Public static assets contain no private manuscripts.
- Sessions last up to seven days. HTTPS cookies use HttpOnly, Secure, and SameSite=Strict; signing out immediately revokes the session. Writes require the same origin, and API data responses disable caching.
- Login limits are 10 attempts per IP and 300 globally per 15 minutes; only failed attempts count, and the device used for the last successful login bypasses the global limit so a flood of failures cannot lock it out. Account privacy is not end-to-end encryption; Cloudflare account administrators can still access the database.
- Version checks prevent old windows from overwriting newer drafts. Refresh or reopen the library for updates from other devices; live collaboration is not supported. Language changes affect the interface only, and counts measure non-whitespace characters.

| Resource | Free allowance (checked 2026-12-03) |
| --- | --- |
| Workers | 100,000 requests/day; 10 ms CPU/request |
| D1 reads / writes | 5,000,000 rows read/day; 100,000 rows written/day |
| D1 storage | 5 GB/account; 500 MB/database; up to 10 databases |
| D1 Time Travel | 7 days |

See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) for current allowances. Check actual usage and performance in the Cloudflare dashboard after deploying.

</details>

## Run locally

<details>
<summary>Development or local preview (requires Node.js 22+ and npm)</summary>

To preview the interface and write locally:

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`. This mode needs no login and stores manuscripts in the current browser.

To test login and D1:

```bash
cp .dev.vars.example .dev.vars
```

Fill in the three values from [account setup](#account-setup) in `.dev.vars`, then run:

```bash
npm run cf:migrate:local
npm run cf:dev
```

Open the printed URL, usually `http://localhost:8787`. `.dev.vars` is ignored by Git, and the local database is separate from production.

For LAN access, stop anything using port 5173, run `npm run cf:lan`, then use your machine's LAN IP on port 5173. This uses local credentials and D1. `npm run preview` only serves static assets.

Development checks:

```bash
npm run build
npm run test:e2e
npm run test:cloud
npx wrangler deploy --dry-run
```

Browser tests use system Chrome by default; alternatively set `CHROME_PATH` or install Playwright Chromium. Cloud tests use temporary local D1 and test credentials, without accessing production. After deploying, use an incognito window to verify anonymous `/api/books` requests return 401, saved books are readable after login in another browser, and signing out restores 401 responses.

</details>

## FAQ

| Problem | Solution |
| --- | --- |
| “Login is not configured” / 503 | Check all three Worker Secrets are saved and deployed, with valid password and key lengths |
| D1 migration permission denied | Add Account → D1 → Edit to the deployment token, then retry |
| Database not found | Check the database ID and account; dashboard imports require replacing the all-zero ID in the config |
| `no such table` | Use `npm run deploy` as the deploy command; locally run `npm run cf:migrate:local` |
| Page loads but login/save fails | Deploy the complete Worker with the `DB` binding; uploading only `dist` does not provide the API |
| 401 / 429 | Sign in again for 401; for 429, wait for the current 15-minute rate window to end |
| Save conflict / 409 | Download current drafts, then reload to check the cloud version |
| Book size exceeded / 413 | Split chapters over 256 KB; trim snapshots if a book including snapshots exceeds 20 MB |
| Local manuscripts missing in the cloud | Local and cloud storage are separate; import is not available yet |
| Manuscript language unchanged | Language switching translates only the interface; manuscript text stays the same |
