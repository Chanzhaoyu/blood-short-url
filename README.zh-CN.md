> [!WARNING]
> 早期 pre-alpha 软件：API、配置、数据库结构和行为可能发生不兼容变更，尚未经过生产环境加固。

# Blood Short URL

[English](README.md) | 简体中文

用 Blood 编写的轻量短链服务：SQLite 持久化、进程内 LRU 跳转缓存、公开 302 跳转、管理 API、密码登录、点击统计与静态前端托管。

## 界面预览

| 管理后台 | 接口文档 |
| --- | --- |
| ![管理后台](docs/screenshots/admin.png) | ![接口文档](docs/screenshots/docs.png) |

管理后台支持短链管理、搜索筛选、批量操作、二维码、导入导出与点击统计。接口文档读取本地 `/openapi.json` 渲染，支持中英文切换，不依赖 CDN。

## 性能参考

以下构建体积、运行资源和初始吞吐数据为历史本机回环测试（Apple Silicon arm64、macOS、Blood v0.0.26 release 构建），仅作量级参考，不代表生产 SLA。下文另列 Blood 0.0.30 的同机跳转对比测试。

### 构建产物

| 项目 | 原始大小 | gzip | brotli |
| --- | ---: | ---: | ---: |
| 后端 release 二进制 | 5.58 MB | 2.85 MB | 2.09 MB |
| 前端 `web/dist` 全部文件 | 716 KB | 220 KB | 192 KB |
| 文档页按需 chunk `DocsPage-*.js` | 139 KB | 40.5 KB | — |

- 启动到 `/health` 可响应约 16 ms。
- `/docs` 仅加载本地 `DocsPage` chunk 与 `/openapi.json`（约 26 KB），不使用 Scalar。
- `/` 由后端内嵌返回约 4.6 KB 的状态页，不依赖 `WEB_DIR`。

### 运行时资源

| 场景 | 结果 |
| --- | ---: |
| 空载 RSS / phys_footprint | 约 5.8 MiB / 1.6 MB |
| 1000 条短链入缓存并产生点击后 | phys_footprint 稳定在约 24 MB |
| SQLite 体积（1000 短链 + 1000 点击） | 约 291 KB（点击约 130–150 B/条） |

### 吞吐与延迟

| 接口 | 测试方式 | 结果 |
| --- | --- | ---: |
| `GET /health` | 顺序 | p50 ≈ 0.085 ms，约 9,200 req/s |
| `GET /health` | `ab -c 20 -n 5000` | 约 29,000 req/s |
| `GET /{uniqueCode}` | 顺序 1000 次 | p50 ≈ 19 ms，p95 ≈ 29 ms，约 49 req/s |
| `GET /{uniqueCode}` | `ab -c 20 -n 500` | 约 51 req/s |
| `POST /api/url/shorten` | 顺序 1000 次 | 约 22 ms/次，约 45 req/s |

### Blood 0.0.30 跳转复测

在 Apple M1 / macOS 上，使用相同 Blood 0.0.30 工具链的 release 构建和隔离的本地数据库，对比存储切换到 WAL、并在打开连接时一次性设置 `synchronous=NORMAL`（不在请求路径上切换 PRAGMA）前后的表现。每轮先 `init` 新库、创建一条短链、发送一次预热 GET，再执行 `ab -c 20 -n <N> http://127.0.0.1:<port>/<code>`。

| 场景 | 每秒请求数 | p50 | p95 | p99 |
| --- | ---: | ---: | ---: | ---: |
| 优化前（`-n 1000`，DELETE 日志模式，FULL 同步） | 57.70 | 343 ms | 379 ms | 422 ms |
| 优化后（`-n 1000`，WAL + NORMAL） | 18,513 | 1 ms | 2 ms | 2 ms |
| 优化后（`-n 20000`） | 21,780 | 1 ms | 1 ms | 2 ms |
| 优化后（`-n 100000`） | 20,357 | 1 ms | 1 ms | 2 ms |

同样 `-n 1000` 从 57.70 提升到 18,513 req/s（约 320 倍），持续压测稳定在 20,000 req/s 以上。每轮均为 0 失败请求；结束后点击数完整（`-n 100000` 对应 100,002 条：100,000 次跳转加预热和空闲后的一次校验 GET），`PRAGMA integrity_check` 返回 `ok`。使用自动短码的 `POST /api/url/shorten`（`ab -c 1 -n 1000`）从 55.24 提升到 5,490 req/s；ab 会把 HTTP 201 计为 "failed"，实际 100 / 1,000 条短链均已创建。以上为本机回环数据，不代表生产 SLA。

写入策略：单连接运行在 WAL 模式并使用 `synchronous=NORMAL`，提交不再逐次 fsync，检查点仍会同步日志。已提交事务在进程崩溃后不会丢失；断电或内核崩溃可能回滚最近的提交，但数据库保持一致。WAL 每次点击约增长 12 KB；`wal_autocheckpoint=16000`（约 64 MB）在持续写入时为其设上限，服务 100 ms 的 tick 在发现 WAL 大小不再变化后（写入停止约 100–200 ms）执行检查点并截断 WAL，把常规检查点移出请求路径。sidecar 文件与备份说明见[部署](#部署)一节。

## 快速开始

需要 Blood 工具链（锁定 `v0.0.30`）、Clang、Node.js 22+ 与 pnpm。

```sh
# 后端（在仓库根目录执行；从当前目录读取 .env）
cp .env.example .env        # 设置 SECRET_KEY，可选设置 ADMIN_PASSWORD
blood run .                 # 编译并运行开发服务
blood run . -- init         # 显式初始化数据库
blood check
blood test
blood lint

# 前端（另开终端）
cd web
pnpm install --frozen-lockfile
pnpm dev                    # Vite 开发服务器，代理 /api 到 127.0.0.1:9031
pnpm typecheck
pnpm build                  # 构建到 web/dist/
pnpm gen:api                # 修改 openapi.json 后重新生成类型
```

发布构建：

```sh
blood build --release blood_short_url.main -o release/short-url
cd web && pnpm build
```

`blood run` 的参数放在 `--` 之后。OpenAPI 契约位于 `web/public/openapi.json`，由 `blood test` 校验与后端路由是否一致。

## 配置

配置从当前工作目录的 `.env` 读取，示例见 `.env.example`。

| 键 | 说明 |
| --- | --- |
| `DATABASE_URL` | 必填，`file:<path>`；开发环境可用相对路径，生产必须使用绝对路径 |
| `SECRET_KEY` | 必填，至少 16 位；拒绝弱值和占位值 |
| `ADMIN_PASSWORD` | 可选，至少 12 位且不能等于 `SECRET_KEY`；未设置时关闭密码登录 |
| `WEB_DIR` | 可选前端构建目录；目录内存在 `index.html` 时开放 `/admin`、`/admin/*`、`/docs`、`/assets/*`、`/openapi.json` |
| `DOMAIN` | 生成 `shortUrl` 的 origin；默认 `http://localhost:<PORT>` |
| `HOST` | 监听地址；默认 `127.0.0.1`；非生产仅允许 `127.0.0.1` 或 `localhost` |
| `PORT` | 监听端口；默认 `9031` |
| `CACHE_TTL` / `CACHE_MAX_KEYS` | 跳转缓存 TTL（秒，默认 `7200`，`0` 不设默认 TTL）与最大条目数（默认 `5000`） |
| `NODE_ENV` | 设为 `production` 时启用生产数据库检查 |

数据库初始化：

- `short-url init`（或开发环境的 `blood run . -- init`）幂等创建数据库、`Urls`/`Clicks` 表与索引，并自动创建父目录。
- 开发环境缺失数据库会自动创建；生产环境要求数据库已存在并先执行 `init`。
- 仅支持当前第一版表结构，不执行迁移；生产环境缺少 `Urls` 或 `Clicks` 表时拒绝启动。

鉴权：管理接口接受 `Secret-key` 请求头或 `Authorization: Bearer <token>`。`POST /api/auth/login` 使用 `ADMIN_PASSWORD` 换取 8 小时内存令牌（重启失效）；`POST /api/auth/logout` 注销令牌。登录失败 60 秒内超过 5 次返回 429。

## 部署

将同一版本的 `short-url` 二进制与 `web/dist/` 一起部署。生产 `.env` 示例：

```sh
NODE_ENV=production
DATABASE_URL=file:/var/lib/short-url/short-url.db
SECRET_KEY=<至少16位随机字符>
# ADMIN_PASSWORD=<至少12位且不同于SECRET_KEY>
DOMAIN=https://s.example.com
HOST=0.0.0.0
PORT=9031
WEB_DIR=/usr/local/share/short-url/web
```

在 `.env` 所在目录初始化数据库：

```sh
cd /var/lib/short-url
/usr/local/bin/short-url init
```

使用 PM2 启动：

```sh
cd /var/lib/short-url
pm2 start /usr/local/bin/short-url --name short-url --interpreter none
pm2 save
pm2 startup
```

常用命令：`pm2 logs short-url`、`pm2 restart short-url`、`pm2 stop short-url`。升级或回滚时同时替换二进制与前端目录。

### 数据库存储与备份

- 启动与 `init` 会把数据库切换到 WAL 模式，并在连接上设置 `synchronous=NORMAL`。WAL sidecar 文件（`<db>-wal`、`<db>-shm`）与数据库同目录，因此该目录必须可写，且位于支持 WAL 共享内存的本地文件系统上；不支持网络文件系统。
- 已提交写入在进程崩溃后不会丢失；断电或内核崩溃可能回滚最近的提交，但数据库保持一致。服务固定使用 `NORMAL`；若要求每次提交都落盘，需要把 `app.blood` 中 `configure_storage` 改为 `PRAGMA synchronous=FULL`（会恢复上文中被去掉的逐次 fsync）。
- 服务运行期间复制或备份时，请将 `short-url.db`、`short-url.db-wal`、`short-url.db-shm` 一起复制，或使用 SQLite 感知的备份方式。正常关闭（`SIGINT`/`SIGTERM`）会完成检查点并移除 sidecar 文件，主库文件即完整。异常退出后请保留 sidecar 并重启服务（或用 SQLite 打开数据库）以回放 WAL，不要删除它们。
- 写入停止后 WAL 会被自动检查点并截断；持续写入时由 `wal_autocheckpoint=16000` 页（约 64 MB）限制其大小。

## 路由

- `GET /` — 后端直接返回的状态页；检查 SQLite，正常返回 200 `All systems operational`，异常返回 503 `Service unavailable`，不依赖 `WEB_DIR`。
- `GET /health` — 公开 JSON 健康检查（`SELECT 1`）。
- `GET /{uniqueCode}` — 公开 302 跳转；GET 请求记录点击。
- `POST /api/auth/login`、`POST /api/auth/logout` — 密码登录与 Bearer 令牌注销。
- `/api/url/*` — 受保护的管理 API（创建、列表、详情、更新、删除、统计）。
- `GET /admin`、`/admin/*`、`/docs` — 前端 SPA 路由；`WEB_DIR` 可用时提供 `GET /assets/*` 与 `GET /openapi.json`。

`/admin`、`/api`、`/assets`、`/docs`、`/health`、`/openapi.json` 为保留短码，不能用于创建短链。

## 项目结构

```text
app.blood              # 路由、请求处理、鉴权、静态托管、SQLite 初始化
auth/                  # .env 配置、Secret-key 校验、内存会话与限流
home/                  # 后端返回的状态页 HTML/CSS
url/                   # 缓存、短链、筛选、模型、点击统计
web/                   # React 管理后台与接口文档
  public/openapi.json  # OpenAPI 契约来源
  src/                 # 页面、组件、API 客户端、i18n、生成类型
docs/screenshots/      # README 截图
.env.example
package.blood
package.lock
AGENTS.md
```

## 许可证

[MIT](LICENSE)
