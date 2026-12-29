> [!WARNING]
> 本项目处于早期 pre-alpha 阶段。API、配置、数据库结构和行为可能随时发生不兼容变更，尚未经过生产环境验证，请勿直接用于生产。

# Blood Short URL

用 **Blood** 编写的轻量短链 HTTP 服务：SQLite 持久化、进程内 LRU 缓存、公开短链跳转，以及受 `Secret-key` 保护的管理 API。

- 单一可执行文件部署
- 绑定参数 SQLite 读写，非生产首次启动自动初始化表结构
- 自定义短码与自动 6 位 Base62 短码
- 启停、到期时间、软删除
- `Secret-key` 请求头鉴权
- 进程内 LRU 缓存（TTL + 容量上限）

## 快速开始

需要 Blood 工具链与 Clang（`package.lock` 锁定 Blood `v0.0.26`）。

```sh
# 准备配置（必填）
cp .env.example .env
# 编辑 .env，将 SECRET_KEY 设置为至少 16 位随机值，例如：
# openssl rand -hex 32

# 检查并测试
blood check
blood test

# 构建、初始化数据库并启动
blood build --release blood_short_url.main -o release/short-url
./release/short-url init
./release/short-url
```

服务读取当前工作目录下的 `.env`。启动成功时 stderr 输出 `Short URL API listening on 127.0.0.1:9031`；`Ctrl-C` 或 `SIGTERM` 优雅退出。

## 配置

配置文件为当前工作目录下的 `.env`（必填，格式见 `.env.example`）。缺少文件、解析错误、非法配置值或数据库启动检查失败时，向 stderr 输出包含配置项或路径的具体原因并以非零状态退出，不回显密钥值。

| 键 | 默认值 | 说明 |
|---|---|---|
| `DATABASE_URL` | 无（必填） | `file:<path>` 形式，不接受查询参数或片段；示例 `file:./data/short-url.db`，生产使用绝对路径如 `file:/var/lib/short-url/short-url.db` |
| `SECRET_KEY` | 无（必填） | 管理 API 的 `Secret-key` 请求头值；任何环境都拒绝缺失、弱密钥、示例占位值与少于 16 位的值 |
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

## 构建与部署

### 构建与本地运行

```sh
blood build --release blood_short_url.main -o release/short-url
```

`release/` 是约定的构建输出目录，已加入 `.gitignore`。生产环境 `.env` 示例：

```sh
NODE_ENV=production
DATABASE_URL=file:/var/lib/short-url/short-url.db
# 替换为至少 16 位随机值
SECRET_KEY=replace-with-a-random-secret-at-least-16-chars
DOMAIN=https://s.example.com
HOST=0.0.0.0
PORT=9031
```

### systemd 部署（非 root）

仓库提供 `deploy/short-url.service`。以下步骤以 `shorturl` 用户、`/var/lib/short-url` 作为工作目录和数据库目录为例：

```sh
# 1. 创建专用的非 root 用户与数据目录
sudo useradd --system --home-dir /var/lib/short-url --shell /usr/sbin/nologin shorturl
sudo install -d -o shorturl -g shorturl -m 0750 /var/lib/short-url

# 2. 安装二进制
sudo install -o root -g root -m 0755 release/short-url /usr/local/bin/short-url

# 3. 写入 /var/lib/short-url/.env（参考上面的生产示例；密钥文件仅服务用户可读）
sudo install -o root -g shorturl -m 0640 /dev/null /var/lib/short-url/.env
sudo editor /var/lib/short-url/.env

# 4. 首次初始化数据库（生产环境正常启动不会自动建库）
sudo -u shorturl sh -c 'cd /var/lib/short-url && /usr/local/bin/short-url init'

# 5. 安装并启动 systemd 服务
sudo install -m 0644 deploy/short-url.service /etc/systemd/system/short-url.service
sudo systemctl daemon-reload
sudo systemctl enable --now short-url

# 6. 验证
curl -i http://127.0.0.1:9031/health
sudo journalctl -u short-url -f
```

`short-url.service` 使用 `User=shorturl`、`WorkingDirectory=/var/lib/short-url`、`Restart=on-failure`，并限制文件系统写入范围仅为数据目录。部署前可按主机路径调整 `User`、`Group`、`WorkingDirectory`、`ExecStart` 与 `ReadWritePaths`。

### 升级

当前版本仅支持第一版数据库结构，不执行自动迁移。升级前先备份数据库，再替换二进制并重启：

```sh
# 备份（见下方“备份与恢复”）
sudo systemctl stop short-url
sudo install -o root -g root -m 0755 release/short-url /usr/local/bin/short-url
sudo systemctl start short-url
curl -fsS http://127.0.0.1:9031/health
```

替换前确保 `release/short-url` 是由目标提交构建的发布产物。启动失败时服务不会继续监听，先查看 `journalctl -u short-url -n 100 --no-pager` 的具体原因，再决定回滚二进制或恢复备份。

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
- 启动失败具体原因：`Startup failed: <原因>` / `Init failed: <原因>`（配置项、数据库路径或缺少表，不输出密钥）
- 500 内部错误：`Internal request failure: <code>` / `Redirect storage failure: <code>`

需要留存日志时由外部重定向，例如 `./short-url 2>>short-url.log`。

## API

管理接口必须携带 `Secret-key: <SECRET_KEY>` 请求头。

| 方法与路径 | 说明 |
|---|---|
| `GET /health` | 公开健康检查，不要求 `Secret-key`；SQLite 可用时返回 200，否则返回 503 |
| `GET /openapi.json` | 公开的 OpenAPI 3.0.3 文档，包含全部接口、鉴权与错误结构 |
| `GET /docs` | 公开的静态接口说明页与 curl 示例，不依赖外部 CDN |
| `GET /admin` | 公开的静态管理后台页面，输入 `Secret-key` 后在浏览器管理短链 |
| `GET /{uniqueCode}` | 公开跳转：有效短链返回 302 与原始 `Location`；其他情况返回 404 HTML |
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

### 健康检查

`GET /health` 不需要 `Secret-key`，对 SQLite 执行 `SELECT 1` 检查存储可用性：

```sh
curl -i http://127.0.0.1:9031/health
```

```json
{"status":"ok"}
```

SQLite 查询失败时返回 `503` 与 `{"status":"fail","code":"DATABASE_UNAVAILABLE"}`，同时向 stderr 输出错误日志。`HEAD /health` 同样可用；`health`、`docs`、`openapi.json`、`admin` 等是保留短码，不能用于创建短链。

### 接口文档

- `GET /openapi.json`：OpenAPI 3.0.3 JSON，覆盖健康检查、短链跳转和全部管理接口，声明 `Secret-key` 鉴权与统一错误信封。
- `GET /docs`：静态 HTML 文档，展示接口说明、响应结构和 curl 示例，不加载外部 CDN。
- `GET /admin`：单个内嵌 HTML 管理页面（原生 JS，无外部 CDN），支持保存密钥、分页列表、搜索、新建、编辑、启停、删除二次确认和复制短链。密钥只保存在 `sessionStorage`；所有用户数据通过 `textContent` 渲染；响应设置基于脚本与样式哈希的 CSP。页面本身公开，数据接口仍校验 `Secret-key`。

### 创建示例

```sh
curl -X POST http://127.0.0.1:9031/api/url/shorten \
  -H 'Secret-key: replace-with-a-long-random-secret' \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/hello","uniqueCode":"hello","remark":"示例"}'
```

字段：

- `url`：必填，仅接受 `http` / `https`，trim 后最多 8192 个 UTF-16 单元；写库前规范化为 ASCII URL，路径、查询和片段做 UTF-8 百分号编码，已有 `%XX` 不重复编码，中文域名转换为 Punycode（`xn--`）。
- `uniqueCode`：可选，留空自动生成 6 位 Base62 短码；自定义码为 3–32 位字母、数字、`_` 或 `-`，不能是保留字或已占用的码。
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

### 修改短链

`PATCH /api/url/{uniqueCode}` 可修改 `url`、`remark`、`extendsStr`、`isEnabled`、`expiredAt`。`uniqueCode` 与 `shortUrl` 不可修改；至少提供一个可更新字段。写入后失效对应跳转缓存。

### 删除

`DELETE /api/url/{uniqueCode}` 执行软删除并停用，成功后该短码不再公开跳转，查询详情返回 404。

## 行为说明

- **跳转判定**：未删除、已启用且未到期（`expiredAt` 为空或严格大于当前时间）才跳转。
- **跳转地址**：`Location` 始终是 ASCII 规范化 URL；数据库中的旧数据在跳转时也会进行 Punycode 与百分号编码规范化。
- **短链域名**：`shortUrl` 与按域名搜索均使用当前 `DOMAIN`。
- **缓存**：LRU 命中会刷新最近使用顺序但不延长到期时间；缓存有效期同时受 `CACHE_TTL` 和短链到期时间限制。
- **并发模型**：服务由单线程事件循环处理；`App.Live` 通过 `Mutex<Service>` 访问 SQLite 与缓存，无跨线程竞争。
- **持久化**：使用 `bsqlite` 参数绑定；时间列统一存储毫秒整数。

## 项目结构

单包 Blood 项目：`package.blood` 所在目录即包根目录，内部子目录保持命名空间 `blood_short_url`；测试为与源文件同目录的 `*_tests.blood`，`blood build` 时自动跳过。

```text
.
├── app.blood               # HTTP 路由、启动、SQLite 初始化
├── app_tests.blood         # 健康检查、初始化、文档与管理页测试
├── admin/
│   └── admin.blood         # /admin 内嵌管理页面
├── auth/
│   ├── auth.blood          # .env 配置加载、域名归一化、Secret-key 鉴权
│   └── auth_tests.blood    # 鉴权与配置校验测试
├── deploy/
│   └── short-url.service   # systemd 部署单元
├── docs/
│   └── openapi.blood       # /openapi.json 与 /docs 静态内容
├── url/
│   ├── links.blood         # 缓存与短链创建、更新、删除
│   ├── links_tests.blood   # LRU 缓存与 SQLite 生命周期测试
│   ├── filters.blood       # 列表筛选与分页
│   ├── filters_tests.blood # 筛选 SQL 与分页参数测试
│   ├── model.blood         # 数据模型、校验与 JSON 响应
│   └── model_tests.blood   # 日期、URL 与长度边界测试
├── .env.example            # 配置模板
├── .gitignore
├── AGENTS.md               # 仓库开发约定
├── LICENSE                 # MIT 许可证
├── README.md
├── package.blood           # 包入口、工具链、依赖与能力授权
├── package.lock            # Blood 依赖锁定
└── release/                # 构建输出目录（已忽略）
```

测试统一通过 `blood test` 运行。

## 许可证

本项目采用 [MIT License](LICENSE)。
