> [!WARNING]
> Early pre-alpha software: APIs, configuration, database schema, and behavior may change incompatibly. It has not been hardened for production use.

# Blood Short URL

English | [简体中文](README.zh-CN.md)

A lightweight short link service written in Blood: SQLite persistence, in-memory LRU redirect cache, public 302 redirects, management API, password login, click analytics, and static frontend hosting.

## Screenshots

| Admin console | API docs |
| --- | --- |
| ![Admin console](docs/screenshots/admin.png) | ![API docs](docs/screenshots/docs.png) |

The admin console supports link management, search and filtering, bulk actions, QR codes, CSV/JSON import/export, and click statistics. API docs are rendered locally from `/openapi.json` with Chinese/English switching and no CDN dependencies.

## Performance

Local loopback measurements on Apple M1 / macOS with a Blood 0.0.30 release build and an isolated local database. They are order-of-magnitude references, not a production SLA.

Each redirect run `init`s a fresh database, creates one link, sends one warm-up GET, then runs `ab -c 20 -n <N> http://127.0.0.1:<port>/<code>`.

| Scenario | Requests/sec | p50 | p95 | p99 |
| --- | ---: | ---: | ---: | ---: |
| `GET /{uniqueCode}`, `-n 1000` | 18,513 | 1 ms | 2 ms | 2 ms |
| `GET /{uniqueCode}`, `-n 20000` | 21,780 | 1 ms | 1 ms | 2 ms |
| `GET /{uniqueCode}`, `-n 100000` | 20,357 | 1 ms | 1 ms | 2 ms |

Every run finished with 0 failed requests; all clicks were present afterwards (100,002 rows for `-n 100000`: 100,000 redirects plus the warm-up and one post-idle check GET) and `PRAGMA integrity_check` returned `ok`. `POST /api/url/shorten` with auto-generated codes (`ab -c 1 -n 1000`) reached 5,490 req/s; ab counts HTTP 201 as "failed", and all 1,000 links were created.

Redirects run on SQLite in WAL mode with `synchronous=NORMAL` configured once at connection open. See [Database storage and backups](#database-storage-and-backups) for durability, WAL, and backup details.

## Quick Start

Requirements: Blood 0.0.30 toolchain (pinned in `package.blood` and `package.lock`), Clang, Node.js 22+, and pnpm.

```sh
# Backend (run from the repo root; reads .env from the current directory)
cp .env.example .env        # set SECRET_KEY; optionally set ADMIN_PASSWORD
blood run .                 # compile and run
blood run . -- init         # initialize the database explicitly
blood check
blood test
blood lint

# Frontend (in a separate terminal)
cd web
pnpm install --frozen-lockfile
pnpm dev                    # Vite dev server, proxies /api to 127.0.0.1:9031
pnpm typecheck
pnpm build                  # builds to web/dist/
pnpm gen:api                # regenerate types after editing openapi.json
```

Release build:

```sh
blood build --release blood_short_url.main -o release/short-url
cd web && pnpm build
```

Arguments for `blood run` go after `--`. The OpenAPI contract lives in `web/public/openapi.json` and is validated against backend routes by `blood test`.

## Configuration

Configuration is loaded from `.env` in the current working directory. See `.env.example`.

| Key | Description |
| --- | --- |
| `DATABASE_URL` | Required, `file:<path>`; relative path in development, absolute path in production |
| `SECRET_KEY` | Required, at least 16 characters; weak and placeholder values are rejected |
| `ADMIN_PASSWORD` | Optional, at least 12 characters, must differ from `SECRET_KEY`; password login is disabled when unset |
| `WEB_DIR` | Optional frontend build directory; enables `/admin`, `/admin/*`, `/docs`, `/assets/*`, and `/openapi.json` when it contains `index.html` |
| `DOMAIN` | Origin used to generate `shortUrl`; defaults to `http://localhost:<PORT>` |
| `HOST` | Listen address; defaults to `127.0.0.1`; non-production allows only `127.0.0.1` or `localhost` |
| `PORT` | Listen port; defaults to `9031` |
| `CACHE_TTL` / `CACHE_MAX_KEYS` | Redirect cache TTL in seconds (default `7200`; `0` disables the default TTL) and max entries (default `5000`) |
| `NODE_ENV` | Set to `production` to enable production database checks |

Database initialization:

- `short-url init` (or `blood run . -- init` in development) idempotently creates the database, `Urls`/`Clicks` tables, and indexes, including parent directories.
- Development auto-creates a missing database; production requires the database to exist and to be initialized first.
- Only the initial schema is supported; migrations are not performed. Production refuses to start if `Urls` or `Clicks` is missing.

Authentication: management APIs accept either the `Secret-key` header or `Authorization: Bearer <token>`. `POST /api/auth/login` exchanges `ADMIN_PASSWORD` for an 8-hour in-memory token (invalidated on restart); `POST /api/auth/logout` revokes it. Failed logins are rate-limited (5 failures per 60 seconds → 429).

## Deployment

Deploy the `short-url` binary together with `web/dist/` from the same build. Example production `.env`:

```sh
NODE_ENV=production
DATABASE_URL=file:/var/lib/short-url/short-url.db
SECRET_KEY=<at-least-16-random-characters>
# ADMIN_PASSWORD=<at-least-12-characters-and-different-from-SECRET_KEY>
DOMAIN=https://s.example.com
HOST=0.0.0.0
PORT=9031
WEB_DIR=/usr/local/share/short-url/web
```

Initialize the database once from the `.env` directory:

```sh
cd /var/lib/short-url
/usr/local/bin/short-url init
```

Run with PM2:

```sh
cd /var/lib/short-url
pm2 start /usr/local/bin/short-url --name short-url --interpreter none
pm2 save
pm2 startup
```

Useful commands: `pm2 logs short-url`, `pm2 restart short-url`, `pm2 stop short-url`. Replace both the binary and frontend directory together when upgrading or rolling back.

### Database storage and backups

- Startup and `init` switch the database to WAL mode with `synchronous=NORMAL` on the connection. WAL sidecar files (`<db>-wal`, `<db>-shm`) live next to the database, so the directory must be writable and on a local filesystem that supports WAL shared memory; network filesystems are not supported.
- Committed writes survive a process crash. A power loss or kernel crash can roll back the most recent commits, but the database stays consistent. The service always configures `NORMAL`; if every commit must be disk-synced, change `configure_storage` in `app.blood` to `PRAGMA synchronous=FULL`.
- While the service runs, copy or back up `short-url.db`, `short-url.db-wal` and `short-url.db-shm` together, or use a SQLite-aware backup. After a clean shutdown (`SIGINT`/`SIGTERM`) the WAL is checkpointed, the sidecars are removed, and the main file is complete. After an unclean exit keep the sidecars and restart the service (or open the database with SQLite) so the WAL is replayed instead of deleted.
- The WAL is checkpointed and truncated automatically after writes pause; under continuous load it is bounded by `wal_autocheckpoint=16000` pages (~64 MB).

## Routes

- `GET /` — backend-rendered status page; checks SQLite and returns 200 `All systems operational` or 503 `Service unavailable`, independent of `WEB_DIR`.
- `GET /health` — public JSON health check (`SELECT 1`).
- `GET /{uniqueCode}` — public 302 redirect; records clicks on GET (not HEAD).
- `POST /api/auth/login`, `POST /api/auth/logout` — password login and bearer token logout.
- `GET /api/url/page` — list links with filters and pagination.
- `POST /api/url/shorten` — create a link.
- `GET`, `PATCH`, `DELETE /api/url/{uniqueCode}` — fetch, update, or soft-delete a link.
- `GET`, `PATCH /api/url/{uniqueCode}/detail` — detail fetch and update aliases.
- `GET /api/url/{uniqueCode}/stats?days=7|30` — click statistics (defaults to 30 days).
- `GET /admin`, `GET /admin/*`, `GET /docs` — frontend SPA routes served when `WEB_DIR/index.html` exists.
- `GET /assets/*`, `GET /openapi.json` — static assets and OpenAPI document from `WEB_DIR`.

The case-insensitive short codes `admin`, `api`, `assets`, `docs`, `favicon.ico`, `favicon.png`, `health`, `openapi.json`, `robots.txt`, `sitemap.xml`, and `theme.js` are reserved and cannot be used.

## Project Layout

```text
app.blood              # routes, request handling, auth, static serving, SQLite init, WAL policy
auth/                  # .env config, Secret-key checks, in-memory sessions and rate limits
home/                  # backend-served status page HTML/CSS
url/                   # cache, links, filters, models, click statistics
web/                   # React admin console and API docs
  public/openapi.json  # OpenAPI contract source
  src/                 # pages, components, API client, i18n, generated types
docs/screenshots/      # README screenshots
.env.example
package.blood
package.lock
AGENTS.md
```

## License

[MIT](LICENSE)
