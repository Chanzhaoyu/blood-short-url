> [!WARNING]
> Early pre-alpha software: APIs, configuration, database schema, and behavior may change incompatibly. It has not been hardened for production use.

# Blood Short URL

English | [简体中文](README.zh-CN.md)

A lightweight short link service written in Blood: SQLite persistence, in-memory LRU redirect cache, public 302 redirects, management API, password login, click analytics, and static frontend hosting.

## Screenshots

| Admin console | API docs |
| --- | --- |
| ![Admin console](docs/screenshots/admin.png) | ![API docs](docs/screenshots/docs.png) |

The admin console supports link management, search and filtering, bulk actions, QR codes, import/export, and click statistics. API docs are rendered locally from `/openapi.json` with Chinese/English switching and no CDN dependencies.

## Performance

Local loopback measurements (Apple Silicon arm64, macOS, Blood v0.0.26 release build). These are order-of-magnitude references, not a production SLA.

### Build size

| Artifact | Raw | gzip | brotli |
| --- | ---: | ---: | ---: |
| Backend release binary | 5.58 MB | 2.85 MB | 2.09 MB |
| Frontend `web/dist` (all files) | 716 KB | 220 KB | 192 KB |
| On-demand docs chunk `DocsPage-*.js` | 139 KB | 40.5 KB | — |

- Startup to a healthy `/health` response: ~16 ms.
- `/docs` loads only the local `DocsPage` chunk and `/openapi.json` (~26 KB); Scalar is not used.
- `/` is an inlined status page (~4.6 KB) served directly by the backend, independent of `WEB_DIR`.

### Runtime resources

| Scenario | Result |
| --- | ---: |
| Idle RSS / phys_footprint | ~5.8 MiB / 1.6 MB |
| After 1000 cached links and clicks | phys_footprint plateaus at ~24 MB |
| SQLite size (1000 links + 1000 clicks) | ~291 KB (~130–150 B per click) |

### Throughput and latency

| Endpoint | Method | Result |
| --- | --- | ---: |
| `GET /health` | sequential | p50 ≈ 0.085 ms, ~9,200 req/s |
| `GET /health` | `ab -c 20 -n 5000` | ~29,000 req/s |
| `GET /{uniqueCode}` | sequential, 1000 requests | p50 ≈ 19 ms, p95 ≈ 29 ms, ~49 req/s |
| `GET /{uniqueCode}` | `ab -c 20 -n 500` | ~51 req/s |
| `POST /api/url/shorten` | sequential, 1000 requests | ~22 ms/request, ~45 req/s |

Each redirect records a click synchronously in SQLite; on this machine `fsync` takes ~20 ms and blocks the single-threaded event loop, so redirect throughput is ~50 req/s. Read paths are sub-millisecond. For high-concurrency redirects, consider async/batched click recording or SQLite write tuning.

## Quick Start

Requirements: Blood toolchain (pinned to `v0.0.26`), Clang, Node.js 22+, and pnpm.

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

## Routes

- `GET /` — minimal status page served directly by the backend; checks SQLite and returns `All systems operational` (200) or `Service unavailable` (503), independent of `WEB_DIR`.
- `GET /health` — public JSON health check (`SELECT 1`).
- `GET /{uniqueCode}` — public 302 redirect; records clicks on GET.
- `POST /api/auth/login`, `POST /api/auth/logout` — password login and bearer logout.
- `/api/url/*` — protected management API (create, list, detail, update, delete, stats).
- `GET /admin`, `/admin/*`, `/docs` — frontend SPA routes; `GET /assets/*` and `GET /openapi.json` serve static assets when `WEB_DIR` is available.

`/admin`, `/api`, `/assets`, `/docs`, `/health`, `/openapi.json` are reserved and cannot be used as short codes.

## Project Layout

```text
app.blood              # routes, request handling, auth, static serving, SQLite init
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
