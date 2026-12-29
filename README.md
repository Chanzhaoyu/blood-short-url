> [!WARNING]
> 本项目处于早期 pre-alpha 阶段。API、配置、数据库结构和行为可能随时发生不兼容变更，尚未经过生产环境验证，请勿直接用于生产。

# Blood Short URL

用 **Blood** 编写的轻量短链 HTTP 服务：SQLite 持久化、进程内 LRU 缓存、公开短链跳转，以及受 `Secret-key` 或 Bearer 会话令牌保护的管理 API。管理后台和接口文档由 `web/` 下的独立 React 前端构建，后端只提供 API、跳转、登录和静态文件托管。

- 单一后端可执行文件加静态前端构建产物部署
- 绑定参数 SQLite 读写，非生产首次启动自动初始化表结构
- 自定义短码与自动 6 位 Base62 短码
- 启停、到期时间、软删除
- `Secret-key` 请求头或密码登录后的 Bearer 令牌鉴权
- 进程内 LRU 缓存（TTL + 容量上限）
- `/admin` 管理后台使用密码登录，`/docs` 公开接口文档（Scalar 按需加载）

## 快速开始

需要 Blood 工具链、Clang（`package.lock` 锁定 Blood `v0.0.26`）、Node.js 22+ 与 pnpm。

```sh
# 1. 构建前端（产物在 web/dist/）
cd web
pnpm install --frozen-lockfile
pnpm build
cd ..

# 2. 准备配置（必填）
cp .env.example .env
# 编辑 .env：
# - SECRET_KEY 设置为至少 16 位随机值，例如 openssl rand -hex 32
# - 如需密码登录管理后台，设置 ADMIN_PASSWORD（至少 12 位且不能与 SECRET_KEY 相同）

# 3. 检查、测试与构建后端
blood check
blood test
blood build --release blood_short_url.main -o release/short-url

# 4. 初始化数据库并启动
./release/short-url init
./release/short-url
```

服务读取当前工作目录下的 `.env`。启动成功时 stderr 输出 `Short URL API listening on 127.0.0.1:9031`；`Ctrl-C` 或 `SIGTERM` 优雅退出。默认 `.env.example` 中 `WEB_DIR=./web/dist`，前端构建完成后可访问 `http://127.0.0.1:9031/admin` 与 `http://127.0.0.1:9031/docs`。

### 前端开发

```sh
cd web
pnpm dev
```

Vite 开发服务器将 `/api` 代理到 `http://127.0.0.1:9031`。后端可从仓库根目录用 `./release/short-url` 运行；`/openapi.json` 由 `web/public/openapi.json` 提供，修改接口后运行 `pnpm gen:api` 重新生成类型，并确保 `web/public/openapi.json` 与后端路由一致（`blood test` 含契约测试）。

## 配置

配置文件为当前工作目录下的 `.env`（必填，格式见 `.env.example`）。缺少文件、解析错误、非法配置值或数据库启动检查失败时，向 stderr 输出包含配置项或路径的具体原因并以非零状态退出，不回显密钥值。

| 键 | 默认值 | 说明 |
|---|---|---|
| `DATABASE_URL` | 无（必填） | `file:<path>` 形式，不接受查询参数或片段；示例 `file:./data/short-url.db`，生产使用绝对路径如 `file:/var/lib/short-url/short-url.db` |
| `SECRET_KEY` | 无（必填） | 管理 API 的 `Secret-key` 请求头值；任何环境都拒绝缺失、弱密钥、示例占位值与少于 16 位的值 |
| `ADMIN_PASSWORD` | 未设置 | 可选；管理后台密码登录密码。至少 12 位，拒绝弱值与占位值，且不能与 `SECRET_KEY` 相同；不设置时 `POST /api/auth/login` 返回 503 `AUTH_DISABLED` |
| `WEB_DIR` | 未设置 | 可选；静态前端目录（含 `index.html`）。目录内存在 `index.html` 时开放 `/admin`、`/admin/*`、`/docs`、`/assets/*`、`/openapi.json`，否则这些路径返回 404 |
| `DOMAIN` | `http://localhost:<PORT>` | 生成 `shortUrl` 的基础地址；自动补全协议并去除末尾斜杠，仅接受不含路径、查询、片段和用户信息的 origin |
| `HOST` | `127.0.0.1` | 监听地址；非生产环境仅允许 `127.0.0.1` 或 `localhost` |
| `PORT` | `9031` | 监听端口，范围 1–65535 |
| `CACHE_TTL` | `7200` | 跳转缓存默认 TTL（秒），非负整数；`0` 表示不设置默认上限 |
| `CACHE_MAX_KEYS` | `5000` | 缓存最大条目数，整数，最小 1 |
| `NODE_ENV` | 未设置 | 仅 `production` 启用生产约束 |

### SQLite 初始化

- 显式初始化：`./short-url init` 按 `.env` 创建 SQLite 文件、`Urls` 表和唯一索引，并自动创建缺失的父目录；可重复执行，不覆盖或修改已有数据；已存在的表缺少所需列时失败。
- **非生产环境**：正常启动时，`DATABASE_URL` 指向的 SQLite 文件不存在会自动创建文件、`Urls` 表和唯一索引。
- **生产环境（`NODE_ENV=production`）**：正常启动不会创建数据库；要求 `DATABASE_URL` 为绝对路径、文件已存在（普通文件且硬链接数为 1）且包含 `Urls` 表。新环境先执行 `./short-url init`，再正常启动。
- **已有数据库**：目标文件必须是普通文件且硬链接数为 1；仅支持当前第一版 `Urls` 表结构，不执行迁移或补建，缺少所需列时启动失败。

## 鉴权与登录

- **`Secret-key`**：`Secret-key: <SECRET_KEY>` 请求头，使用 SHA-256 摘要与常量时间比较。
- **密码登录**：配置 `ADMIN_PASSWORD` 后，`POST /api/auth/login`（JSON `{"password":"..."}`）返回随机令牌与 8 小时有效期。令牌只保存在进程内存，重启后全部失效；数量上限 64，过期项自动清理。连续登录失败会触发限流（每分钟最多 5 次失败，超出返回 429）。
- **登出**：`POST /api/auth/logout` 携带 `Authorization: Bearer <token>` 立即使当前令牌失效。
- **管理接口**：接受 `Secret-key` 请求头或 `Authorization: Bearer <token>`。前端把令牌保存在 `sessionStorage`，收到 401 时清除令牌并返回 `/admin/login`。
- 密码和令牌不会写入日志。

## API

`GET /admin` 前端页面公开加载，但管理功能需要登录；`/docs` 与 `/openapi.json` 公开。管理接口必须携带 `Secret-key` 请求头或 Bearer 令牌。`WEB_DIR` 未配置或其目录缺少 `index.html` 时，所有静态路径返回 404。

| 方法与路径 | 说明 |
|---|---|
| `GET /health` | 公开健康检查，不要求鉴权；SQLite 可用时返回 200，否则返回 503 |
| `POST /api/auth/login` | 使用 `ADMIN_PASSWORD` 登录，返回 `data.token` 与 `data.expiresAt` |
| `POST /api/auth/logout` | 使用 Bearer 令牌登出，令牌立即失效 |
| `GET /openapi.json` | 公开的 OpenAPI 3.0.3 文档（来源 `web/public/openapi.json`） |
| `GET /docs` | 公开的接口文档页，按需加载本地打包的 Scalar |
| `GET /admin`、`GET /admin/*` | 管理后台单页应用入口（静态文件） |
| `GET /assets/*` | 带哈希的前端静态资源（长缓存） |
| `GET /{uniqueCode}` | 公开跳转：有效短链返回 302 与 ASCII `Location`；其他情况返回 404 HTML |
| `POST /api/url/shorten` | 创建短链，返回 201 |
| `GET /api/url/page` | 筛选并分页列出短链 |
| `GET /api/url/{uniqueCode}` | 查询未删除短链 |
| `GET /api/url/{uniqueCode}/detail` | 与上一接口等价 |
| `PATCH /api/url/{uniqueCode}` | 修改短链 |
| `PATCH /api/url/{uniqueCode}/detail` | 与上一接口等价 |
| `DELETE /api/url/{uniqueCode}` | 软删除并停用 |

### 响应信封

```json
{"data": {"id": 1, "url": "https://example.com/", "uniqueCode": "example", "shortUrl": "http://localhost:9031/example", "remark": "", "extendsStr": "", "isEnabled": true, "expiredAt": null, "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-01T00:00:00.000Z"}, "msg": "生成成功", "status": "Success"}
```

列表成功响应在顶层额外包含 `count`。失败响应：

```json
{"data": null, "status": "Fail", "code": "CODE_TAKEN", "msg": "短码已被占用"}
```

### 登录示例

```sh
curl -X POST http://127.0.0.1:9031/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"password":"your-admin-password"}'
```

后续请求可使用返回令牌：

```sh
curl http://127.0.0.1:9031/api/url/page \
  -H "Authorization: Bearer $TOKEN"
```

或继续使用 `Secret-key`：

```sh
curl http://127.0.0.1:9031/api/url/page \
  -H 'Secret-key: your-secret-key'
```

### 创建示例

```sh
curl -X POST http://127.0.0.1:9031/api/url/shorten \
  -H 'Secret-key: your-secret-key' \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/hello","uniqueCode":"hello","remark":"示例"}'
```

字段：

- `url`：必填，仅接受 `http` / `https`，trim 后最多 8192 个 UTF-16 单元；写库前规范化为 ASCII URL，路径、查询和片段做 UTF-8 百分号编码，已有 `%XX` 不重复编码，中文域名转换为 Punycode（`xn--`）。
- `uniqueCode`：可选，留空自动生成 6 位 Base62 短码；自定义码为 3–32 位字母、数字、`_` 或 `-`，不能是保留字或已占用的码。`admin`、`api`、`assets`、`docs`、`health`、`openapi.json` 等为保留短码。
- `remark`：可选，最多 2000；`extendsStr`：可选，最多 10000。
- `isEnabled`：可选布尔，默认 `true`。
- `expiredAt`：可选，UTC ISO 字符串或日期，支持时区偏移；`null` / 空串表示永久有效。

### 查询与筛选

`GET /api/url/page` 支持：

- `q`：在目标 URL、当前域名短链、短码和备注中做 ASCII 不区分大小写的字面搜索（最多 200），不会把 `%`、`_` 当通配符。
- `createdAtFrom` / `createdAtUntil`、`expiredAtFrom` / `expiredAtUntil`：左闭右开时间范围。
- `limit`：默认 10，最大 100。
- `page`：从 1 开始的页码，最大 1,000,000；`page` 优先。
- `offset`：从 0 开始的行偏移，最大 1,000,000；未提供 `page` 时生效。

列表默认按 `createdAt`、`id` 降序排列，仅包含未软删除的短链。查询串编码非法时返回 400 `INVALID_QUERY`。

### 修改与删除

- `PATCH /api/url/{uniqueCode}` 可修改 `url`、`remark`、`extendsStr`、`isEnabled`、`expiredAt`。`uniqueCode` 与 `shortUrl` 不可修改；至少提供一个可更新字段。写入后失效对应跳转缓存。
- `DELETE /api/url/{uniqueCode}` 执行软删除并停用，成功后该短码不再公开跳转，查询详情返回 404。

### 健康检查

`GET /health` 不需要鉴权，对 SQLite 执行 `SELECT 1` 检查存储可用性：

```sh
curl -i http://127.0.0.1:9031/health
```

```json
{"status":"ok"}
```

SQLite 查询失败时返回 `503` 与 `{"status":"fail","code":"DATABASE_UNAVAILABLE"}`，同时向 stderr 输出错误日志。

## 构建与部署

### 构建产物

一次发布由两部分组成，必须使用同一提交构建并一起发布：

1. `release/short-url`：Blood 发布构建的后端二进制。
2. `web/dist/`：`web/` 前端项目构建产物（包含 `index.html`、`assets/`、`openapi.json`）。

```sh
# 后端
blood build --release blood_short_url.main -o release/short-url

# 前端
cd web
pnpm install --frozen-lockfile
pnpm build
```

`release/`、`web/node_modules/` 与 `web/dist/` 均已加入 `.gitignore`。

### systemd 部署（非 root）

仓库提供 `deploy/short-url.service`。以下步骤以 `shorturl` 用户、`/var/lib/short-url` 作为工作目录和数据库目录、`/usr/local/share/short-url/web` 作为静态前端目录为例。

```sh
# 1. 创建专用的非 root 用户与数据目录
sudo useradd --system --home-dir /var/lib/short-url --shell /usr/sbin/nologin shorturl
sudo install -d -o shorturl -g shorturl -m 0750 /var/lib/short-url

# 2. 安装后端二进制
sudo install -o root -g root -m 0755 release/short-url /usr/local/bin/short-url

# 3. 安装前端构建产物（WEB_DIR 指向这里）
sudo install -d -o root -g root -m 0755 /usr/local/share/short-url/web
sudo cp -a web/dist/. /usr/local/share/short-url/web/

# 4. 写入 /var/lib/short-url/.env（参考下方生产示例；密钥文件仅服务用户可读）
sudo install -o root -g shorturl -m 0640 /dev/null /var/lib/short-url/.env
sudo editor /var/lib/short-url/.env

# 5. 首次初始化数据库（生产环境正常启动不会自动建库）
sudo -u shorturl sh -c 'cd /var/lib/short-url && /usr/local/bin/short-url init'

# 6. 安装并启动 systemd 服务
sudo install -m 0644 deploy/short-url.service /etc/systemd/system/short-url.service
sudo systemctl daemon-reload
sudo systemctl enable --now short-url

# 7. 验证
curl -i http://127.0.0.1:9031/health
curl -I http://127.0.0.1:9031/admin
curl -I http://127.0.0.1:9031/docs
sudo journalctl -u short-url -f
```

生产环境 `.env` 示例：

```sh
NODE_ENV=production
DATABASE_URL=file:/var/lib/short-url/short-url.db
# 替换为至少 16 位随机值
SECRET_KEY=replace-with-a-random-secret-at-least-16-chars
# 可选：启用管理后台密码登录（至少 12 位，且不能与 SECRET_KEY 相同）
# ADMIN_PASSWORD=replace-with-a-long-admin-password
DOMAIN=https://s.example.com
HOST=0.0.0.0
PORT=9031
WEB_DIR=/usr/local/share/short-url/web
```

`short-url.service` 使用 `User=shorturl`、`WorkingDirectory=/var/lib/short-url`、`Restart=on-failure`，并将文件系统写入范围限制为数据目录；静态前端目录只读。部署前可按主机路径调整 `User`、`Group`、`WorkingDirectory`、`ExecStart` 与 `ReadWritePaths`。

### 升级

数据库仍只支持第一版结构，不执行自动迁移。**后端二进制与 `web/dist/` 必须来自同一版本并一起发布**，避免新前端调用不存在的接口或旧前端缺少新字段。升级前先备份数据库，再一起替换两者：

```sh
# 1. 备份（见下方“备份与恢复”）
# 2. 先构建同一提交的 release/short-url 与 web/dist/
sudo systemctl stop short-url

# 3. 替换后端与前端
sudo install -o root -g root -m 0755 release/short-url /usr/local/bin/short-url
sudo install -d -o root -g root -m 0755 /usr/local/share/short-url/web
if command -v rsync >/dev/null 2>&1; then
  sudo rsync -a --delete web/dist/ /usr/local/share/short-url/web/
else
  sudo rm -rf /usr/local/share/short-url/web/*
  sudo cp -a web/dist/. /usr/local/share/short-url/web/
fi

# 4. 启动并验证
sudo systemctl start short-url
curl -fsS http://127.0.0.1:9031/health
curl -fsS -o /dev/null http://127.0.0.1:9031/docs
curl -fsS -o /dev/null http://127.0.0.1:9031/openapi.json
```

替换前确保 `release/short-url` 与 `web/dist/` 是由目标提交构建的产物。启动失败时服务不会继续监听，先查看 `journalctl -u short-url -n 100 --no-pager` 的具体原因，再决定回滚二进制和前端产物或恢复数据库备份。建议升级前把旧二进制和旧 `web/dist` 一起另存，以便成对回滚。

### 备份与恢复

备份必须保证一致性，任选一种方式：

1. 在线备份（推荐，服务运行中即可执行，使用 SQLite 在线备份 API）：

```sh
BACKUP=/var/backups/short-url-$(date +%Y%m%d-%H%M%S).db
sudo mkdir -p /var/backups
sudo sqlite3 /var/lib/short-url/short-url.db ".backup '$BACKUP'"
sudo sqlite3 "$BACKUP" "PRAGMA integrity_check;"
```

2. 停服务后复制（简单可靠；正常关闭后 `-wal`/`-shm` 已完成检查点并被清理）：

```sh
BACKUP=/var/backups/short-url-$(date +%Y%m%d-%H%M%S).db
sudo mkdir -p /var/backups
sudo systemctl stop short-url
sudo cp -a /var/lib/short-url/short-url.db "$BACKUP"
sudo systemctl start short-url
```

如果服务异常退出后目录中仍有 `short-url.db-wal` 或 `short-url.db-shm`，要么先重新启动并正常停止一次让检查点完成，要么复制整个数据库目录（包含 `-wal`/`-shm`）。`.env` 含密钥，单独以受限权限备份，不要提交到 Git。

恢复步骤：

```sh
sudo systemctl stop short-url
sudo install -o shorturl -g shorturl -m 0600 "$BACKUP" /var/lib/short-url/short-url.db
# 若目标目录有残留 sidecar，确保服务已停止后移除
sudo rm -f /var/lib/short-url/short-url.db-wal /var/lib/short-url/short-url.db-shm
sudo systemctl start short-url
curl -fsS http://127.0.0.1:9031/health
```

恢复后通过 `/admin` 或 `GET /api/url/page` 确认数据，并检查 `journalctl -u short-url` 无启动错误。

## 日志

日志通过 `std.sys.Stdio.eprintln` 输出到 stderr：

- 启动监听地址
- 启动失败具体原因：`Startup failed: <原因>` / `Init failed: <原因>`（配置项、数据库路径或缺少表，不输出密钥或密码）
- 500 内部错误：`Internal request failure: <code>` / `Redirect storage failure: <code>`

需要留存日志时由外部重定向，例如 `./short-url 2>>short-url.log`。

## 行为说明

- **跳转判定**：未删除、已启用且未到期（`expiredAt` 为空或严格大于当前时间）才跳转。
- **跳转地址**：`Location` 始终是 ASCII 规范化 URL；数据库中的旧数据在跳转时也会进行 Punycode 与百分号编码规范化。
- **短链域名**：`shortUrl` 与按域名搜索均使用当前 `DOMAIN`。
- **缓存**：LRU 命中会刷新最近使用顺序但不延长到期时间；缓存有效期同时受 `CACHE_TTL` 和短链到期时间限制。
- **静态托管**：使用 `http.serve_file`，拒绝符号链接与目录穿越；响应包含 CSP 与 `X-Content-Type-Options: nosniff`。`index.html` 使用 `Cache-Control: no-store`，`/assets/*` 使用一年 `immutable` 长缓存，`/openapi.json` 使用 `no-cache`。
- **会话**：登录令牌仅保存在内存中，重启后需要重新登录；进程内最多保留 64 个未过期令牌。
- **并发模型**：服务由单线程事件循环处理；`App.Live` 通过 `Mutex<Service>` 访问 SQLite、缓存与会话状态，无跨线程竞争。
- **持久化**：使用 `bsqlite` 参数绑定；时间列统一存储毫秒整数。

## 项目结构

系统由 Blood 后端和 `web/` 前端组成；Blood 包根目录即仓库根目录，内部子目录保持命名空间 `blood_short_url`。

```text
.
├── app.blood               # HTTP 路由、请求分派、启动、SQLite 初始化、静态托管
├── app_tests.blood         # 健康检查、初始化、登录、静态托管与契约测试
├── auth/
│   ├── auth.blood          # .env 配置加载、域名归一化、Secret-key 比较
│   ├── auth_tests.blood    # 配置与鉴权测试
│   └── session.blood       # 内存会话令牌与登录失败限流
├── url/
│   ├── links.blood         # 缓存与短链创建、更新、删除
│   ├── links_tests.blood   # LRU 缓存与 SQLite 生命周期测试
│   ├── filters.blood       # 列表筛选与分页
│   ├── filters_tests.blood # 筛选 SQL 与分页参数测试
│   ├── model.blood         # 数据模型、校验与 JSON 响应
│   └── model_tests.blood   # 日期、URL 与长度边界测试
├── web/
│   ├── public/openapi.json # 接口文档来源（openapi-typescript 输入）
│   ├── src/
│   │   ├── lib/            # API 客户端、sessionStorage 令牌、工具函数
│   │   ├── components/ui/  # shadcn/ui 风格基础组件
│   │   ├── pages/          # /admin/login、/admin、/docs
│   │   ├── types/api.ts    # 由 openapi.json 生成的类型
│   │   └── App.tsx, main.tsx, index.css
│   ├── package.json / pnpm-lock.yaml
│   └── vite.config.ts      # 开发代理 /api
├── deploy/
│   └── short-url.service   # systemd 部署单元
├── .env.example            # 配置模板
├── .gitignore
├── AGENTS.md               # 仓库开发约定
├── LICENSE                 # MIT 许可证
├── README.md
├── package.blood           # 包入口、工具链、依赖与能力授权
├── package.lock            # Blood 依赖锁定
└── release/                # 构建输出目录（已忽略）
```

前端由 Vite 本地打包全部依赖，不使用 CDN。类型检查与构建：

```sh
cd web
pnpm typecheck
pnpm build
```

## 许可证

本项目采用 [MIT License](LICENSE)。
