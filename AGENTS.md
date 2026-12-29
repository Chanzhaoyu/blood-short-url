# Repository Guidelines

## 项目概述

`blood_short_url` 是使用 Blood 编写的轻量短链 HTTP 服务：提供公开短链跳转、管理 API、密码登录与静态前端托管，SQLite 持久化，进程内 LRU 缓存加速跳转。管理后台与接口文档是 `web/` 下独立的 Vite + React + TypeScript 前端项目，Blood 不再内嵌 HTML 页面。配置来自必填的 `.env`，日志输出到 stderr。

## 架构与数据流

- 单进程 HTTP 服务：`app.blood` 定义路由，`App.Live` 通过 `http.serve_on_signals` 监听，接收 `SIGINT`/`SIGTERM` 后优雅退出。
- 配置加载：`load_config` 使用 `config.Loader` 读取当前工作目录下的 `.env`，再由 `settings_from` 校验并构造 `Config`（含 `database_url`、可选 `admin_password` 与 `web_dir`）；配置或初始化失败统一返回 `StartupError { msg }`，由 `main` 输出到 stderr 并以非零状态退出。
- 命令行：`main` 返回退出码；无参数启动服务，`init` 子命令校验配置并幂等创建数据库、`Urls` 表与唯一索引。
- 共享状态：启动时创建 `Service { cfg, db, cache, sessions }`，放入 `Mutex<Service>` 并由 `App.Live` 持有；单线程事件循环下每个请求通过 `Mutex.with` 访问数据库、缓存与会话状态。`release_state` 在退出时关闭 SQLite。
- 请求流程：
  1. `handle_request` 按路由 ID 分派（1–16）。
  2. `POST /api/auth/login` 与 `POST /api/auth/logout` 由 `auth_login` / `auth_logout` 处理；登录接口不受保护，登出需要 Bearer 令牌。
  3. `/api/url/*`（ID 1–7）先经 `protect` 校验 `Secret-key` 或 `Authorization: Bearer <token>`，再由 `api_operation` 执行校验、SQL 或缓存操作。
  4. 业务失败使用 `ApiError { status, code, msg }`，由 `handle_api` 统一转换为 JSON 错误信封；未知错误记录到 stderr 并返回通用 500。
  5. `GET /{uniqueCode}` 先查 `Cache`，未命中再查 SQLite；有效则返回 ASCII `Location` 的 302，否则返回极简 HTML 404。
  6. `GET /health` 不经过鉴权，对 SQLite 执行 `SELECT 1`；成功返回 200 JSON，失败记录 stderr 并返回 503 JSON。
  7. `GET /admin`、`GET /admin/*`、`GET /docs` 在 `WEB_DIR/index.html` 存在时返回 `index.html`（`Cache-Control: no-store`）；`GET /assets/*` 返回带哈希的静态资源（一年 `immutable`）；`GET /openapi.json` 返回 `WEB_DIR/openapi.json`。否则这些路径返回 404。
  8. 静态文件使用 `http.serve_file` 与 `SymlinkPolicy.Forbid`：拒绝目录穿越和软链接逃逸；响应附加 CSP、`X-Content-Type-Options: nosniff` 与 `Referrer-Policy: no-referrer`。
- 写操作：`create_link` 绑定参数插入并回读；`apply_patch` 执行参数化更新并清缓存，调用方回读最新记录；`delete_link` 软删除并清缓存。短链响应的 `shortUrl` 始终由当前 `DOMAIN` 与短码重新拼接，不存入数据库。
- 列表流程：`query_filter` 构建带绑定参数的 `WHERE`，`page_links` 执行计数与分页查询。

## 目录结构

Blood 包根目录即仓库根目录，内部子目录保持命名空间 `blood_short_url`，无需额外 `package.blood`。

- `app.blood`：入口、HTTP 路由注册（`register_routes`）、请求分派、启动、SQLite 初始化与静态托管。
- `auth/`：`.env` 配置加载、域名归一化与 `Secret-key` 比较（`auth.blood`）；内存会话令牌与登录失败限流（`session.blood`）；配置测试（`auth_tests.blood`）。
- `url/`：短链缓存/存储（`links.blood`）、列表筛选（`filters.blood`）、数据模型与校验（`model.blood`）及对应测试。
- `web/`：独立前端项目（Vite、React、TypeScript、Tailwind、shadcn/ui 风格组件、TanStack Query、React Router、Scalar、openapi-typescript、pnpm）。
  - `web/public/openapi.json`：接口文档来源，也是类型生成输入；与后端路由的契约由 `blood test` 校验。
  - `web/src/types/api.ts`：由 `pnpm gen:api` 生成的类型，不要手改。
  - 页面：`/admin/login`、`/admin`、`/docs`；令牌仅存 `sessionStorage`，收到 401 返回登录页；Scalar 在 `/docs` 按需加载。
- 测试文件：与源文件同目录的 `*_tests.blood`，`blood build` 自动跳过，`blood test` 自动发现。
- `.env.example`：配置模板；本地 `.env` 被忽略。
- `deploy/short-url.service`：systemd 非 root 部署单元（`WorkingDirectory=/var/lib/short-url`、`Restart=on-failure`、静态前端目录只读）。
- `release/`：后端构建输出目录，已忽略。
- `.blood/`、`web/node_modules/`、`web/dist/` 与构建产物（`/short-url`、`/blood_short_url` 等）已忽略。
- `web/pnpm-workspace.yaml` 固定 `nodeLinker: hoisted`：Blood 加载器会遍历包目录，遇到 pnpm 隔离链接会报错。

## 开发命令

```sh
blood check                                      # 静态检查并同步磁盘
blood test                                       # 运行 *_tests.blood 测试
blood guide                                      # Blood 语法与效果系统速查
blood guide std                                  # 标准库签名
blood build --release blood_short_url.main -o release/short-url  # 构建发布产物

cd web
pnpm install --frozen-lockfile
pnpm typecheck                                   # tsc --noEmit
pnpm build                                       # 构建到 web/dist/
pnpm gen:api                                     # openapi-typescript 重新生成 src/types/api.ts
pnpm dev                                         # Vite 开发服务器，代理 /api 到 9031
```

首次运行：

```sh
cp .env.example .env
./release/short-url init
./release/short-url
```

提交前至少执行 `blood check`、`blood test`；改动前端后执行 `pnpm typecheck && pnpm build`。新增 Blood 依赖后运行 `blood pkg lock` 并提交 `package.lock`。修改接口时同时更新 `web/public/openapi.json` 并运行 `pnpm gen:api`。

## 代码约定与常见模式

- **命名**：文件与函数使用 `snake_case`；类型如 `Config`、`Service`、`Link`、`ApiError`、`Sessions` 使用 `PascalCase`。辅助函数使用清晰动作名（`create_link`、`find_link`、`patch_values`、`query_filter`、`register_routes`）。
- **Blood 语法**：局部变量默认可变，不写 `let mut`；模式匹配用 `if value is .Some(x)`，失败传播用 `?` / `??`；`needs { ... }` 必须写在 `fails { ... }` 前；闭包和 `defer` 注意所有权，线性资源用 `move` 消费。
- **错误处理**：业务校验在 `model.blood` 中返回 `ApiError`，不要直接拼错误 JSON；使用 `invalid`、`bad_field`、`missing`、`internal`。JSON 成功响应用 `success` / `http_json`，失败响应用 `error`。响应状态通过 `http.Response.text(status, ...)` 设置。启动/初始化错误使用 `StartupError { msg }`，消息必须指明配置项、数据库路径或缺表，不包含密钥或密码值。
- **数据库**：只用 `bsqlite` 参数绑定（`?` + `bsqlite.OwnedVal`），禁止把外部输入拼进 SQL 字符串；SQL 片段只拼接代码内常量。时间列统一存毫秒整数（`INTEGER`），读取时只接受整数毫秒；插入/更新显式传时间，不依赖 SQLite 默认时钟。
- **校验**：字符串长度按 UTF-16 单元 `units` 计算；URL 仅允许 HTTP(S)，≤8192，`normalize_url` 用 `std.url.parse` 规范化为 ASCII（中文域名转 Punycode，路径/查询/片段 UTF-8 百分号编码，已有 `%XX` 保留），写库与跳转旧数据都经此处理；备注 ≤2000，扩展信息 ≤10000；自定义短码 3–32 位字母数字 `_` `-`，保留字与重复码拒绝；自动短码为 6 位 Base62 拒绝采样。
- **缓存**：`Cache` 用 `std.OrderedMap` 实现 LRU，命中先移除再插入刷新顺序；失效按 `uniqueCode` 删除。写入路径必须清对应缓存。`CACHE_TTL` 单位为秒，`0` 不设默认 TTL；短链自身到期时间会限制缓存有效期。
- **筛选与分页**：日期过滤左闭右开；`q` 使用 `instr(lower(...), lower(?))` 字面搜索，不拼 LIKE 通配符；`page` 为 1 基页码并优先于 0 基 `offset`，`limit` 限制 1–100；查询串编码非法返回 400 `INVALID_QUERY`。
- **配置**：当前工作目录下必填的 `.env`（从 `.env.example` 复制）；键名大写（`DATABASE_URL`、`SECRET_KEY`、`ADMIN_PASSWORD`、`WEB_DIR`、`DOMAIN`、`HOST`、`PORT`、`CACHE_TTL`、`CACHE_MAX_KEYS`、`NODE_ENV`），未设置的键使用代码默认值。`PORT` 范围 1–65535；数值配置项拒绝非法或溢出整数；`SECRET_KEY` 无默认值，任何环境都要求至少 16 位且拒绝弱值与占位值；`ADMIN_PASSWORD` 可选，设置时要求至少 12 位、不是弱值/占位值且不等于 `SECRET_KEY`；`WEB_DIR` 可选并做路径归一化；`HOST` 必须是受支持的 IPv4 地址或 `localhost`；`DOMAIN` 归一化后必须是仅含协议、主机与可选端口的 origin。使用官方 `config` 包解析 dotenv；解析错误通过 `config.Error` 汇总且不回显敏感值。
- **鉴权与会话**：`protect` 接受精确 `Secret-key` 请求头（SHA-256 摘要 + 常量时间比较）或 `Authorization: Bearer <token>`；令牌为 32 字节随机数的十六进制字符串，有效期 8 小时，仅存内存（重启失效），最多 64 个并清理过期项；登录密码同样用常量时间比较，不写日志；5 次/60 秒失败后返回 429，成功登录清空失败记录。`ADMIN_PASSWORD` 未设置时登录返回 503 `AUTH_DISABLED`。
- **前缀与路由**：新增路由时同时更新 `register_routes`、`handle_request` 分派和 `web/public/openapi.json`，并分配唯一路由 ID；`/admin`、`/admin/*`、`/docs`、`/assets/*`、`/openapi.json`、`/health` 等保持为保留短码。
- **依赖与能力**：依赖声明及 `caps`/`grants` 在 `package.blood`；不要随意增加 Blood 依赖或扩权。`http` 与 `bsqlite` 仅保留运行所需授权，`config` 声明 `.Env` 与 `.Fs`。

## 重要文件

| 文件 | 职责 |
|---|---|
| `package.blood` | 包元数据（应用包名 `blood-short-url`）、入口 `blood_short_url.main`、依赖与能力授权 |
| `package.lock` | 锁定 Blood 依赖版本与提交 |
| `app.blood` | 路由、请求分派、登录/登出、静态托管、服务启动、SQLite 初始化与打开策略 |
| `auth/auth.blood` | `.env` 配置加载、域名归一化、`Secret-key` 比较 |
| `auth/session.blood` | 会话令牌存储、过期清理、数量上限与登录失败限流 |
| `url/links.blood` | LRU 缓存、跳转解析、创建、更新、软删除 |
| `url/filters.blood` | 列表筛选 SQL、分页参数解析与列表响应 |
| `url/model.blood` | `ApiError`、JSON 助手、日期/长度/URL/短码校验、`Link` 映射 |
| `web/public/openapi.json` | OpenAPI 3.0.3 来源文档，覆盖全部路由与 `SecretKey`/`BearerAuth` 两种鉴权 |
| `web/src/types/api.ts` | 由 `openapi-typescript` 生成的 API 类型 |
| `web/src/` | React 管理后台与 Scalar 文档页源码 |
| `deploy/short-url.service` | systemd 部署单元 |
| `*_tests.blood` | 同目录同命名空间测试：`app_tests`、`auth/auth_tests`、`url/filters_tests`、`url/links_tests`、`url/model_tests` |
| `.env.example` | 配置模板（复制为 `.env`） |

## 运行时约束

- 纯 Blood 实现，工具链通过 `package.blood` 的 `toolchain` 与 `package.lock` 固定为 Blood `v0.0.26`；文本文件使用 LF（`.gitattributes`）。
- 部署产物是 `short-url` 二进制加 `web/dist/`；两者必须一起发布。`WEB_DIR` 指向 `web/dist/` 或部署目录，目录内有 `index.html` 时静态路由开放，否则返回 404。
- `init` 子命令：任意环境可按 `.env` 创建 SQLite 文件、`Urls` 表与唯一索引，并自动创建缺失的父目录；可重复执行，不覆盖已有数据，已有表缺少所需列时失败。`.env.example` 使用 `file:./data/short-url.db` 与 `WEB_DIR=./web/dist`，`data/` 已忽略；生产示例使用 `/var/lib/short-url/short-url.db` 与 `/usr/local/share/short-url/web`。
- 非生产环境首次启动：`DATABASE_URL` 指向的文件不存在时自动创建 SQLite 文件、`Urls` 表与唯一索引。
- 已有数据库文件必须为普通文件且硬链接数为 1；仅支持当前第一版 schema，不执行迁移或补建索引；`Urls` 表缺少所需列时启动失败。
- 任何环境启动都要求 `SECRET_KEY` 非空、至少 16 位且不是弱值或占位值。
- `NODE_ENV=production`：`DATABASE_URL` 必须为绝对路径、文件已存在、为普通文件且硬链接数为 1；拒绝缺少 `Urls` 表的库；新环境先运行 `init` 再启动。
- `HOST` 非生产仅允许 IPv4 回环地址（`127.0.0.1` / `localhost`）；绑定解析支持 IPv4 与 `localhost`，不支持 IPv6。
- 静态托管使用 `http.serve_file` 与 `SymlinkPolicy.Forbid`，不依赖可信目录前提之外的自定义路径解析；`index.html` 不缓存，`/assets/*` 长缓存，`/openapi.json` 使用 `no-cache`。
- 日志通过 `std.sys.Stdio.eprintln` 输出到 stderr：启动地址、配置错误、500 内部错误；不输出密码、令牌或密钥值；需要留存时由外部重定向。

## 测试与质量保障

- 测试为同命名空间 `*_tests.blood` 中的 Blood `test "..."`，由 `blood test` 自动发现并运行。
- 当前 23 个测试：
  - `app_tests.blood`：`GET /health`；`init` 幂等建库、生产启动、启动诊断、自动创建父目录；密码登录成功与登出、Bearer/Secret-key 两种鉴权、无效密码/限流/过期、未配置密码时登录关闭；`WEB_DIR` 静态托管与安全头/缓存头、缺失目录或 `index.html` 返回 404、目录穿越与软链接逃逸拒绝；OpenAPI 契约（路径、方法、数量、两种鉴权与主要响应字段）。
  - `auth/auth_tests.blood`：密钥比较、弱密钥/占位值判定、域名归一化；`.env` 解析与默认值、`ADMIN_PASSWORD` 与 `WEB_DIR`；非法配置值与错误诊断；`ADMIN_PASSWORD` 强度与不得等于 `SECRET_KEY`；会话数量上限/过期清理；登录失败限流窗口与成功重置。
  - `url/filters_tests.blood`：日期范围校验、字面搜索 SQL 结构与绑定参数数量、超大 `limit` 收敛、0 基 `offset` 边界。
  - `url/links_tests.blood`：LRU 刷新顺序与 TTL 到期边界；SQLite 创建、重复短码、启停、过期、软删除、缓存失效、自动短码与列表查询；旧数据 Unicode URL 跳转规范化。
  - `url/model_tests.blood`：ISO 时间边界、非法日期、UTF-16 长度、URL 控制字符拒绝、Unicode URL 规范化与 Punycode、现有 `%XX` 保留、文本日期读取拒绝、保留短码 `health`/`docs`/`openapi.json`/`admin` 拒绝。
- 需要 SQLite 的测试使用 `std.sys.MemFs` 或临时目录。
- 契约测试读取 `web/public/openapi.json`，装载 `register_routes` 编译后的路由，逐路由比较 OpenAPI 路径和允许方法（忽略隐式 `HEAD`），并核对路径总数与主要响应字段。修改路由、状态码或响应结构时同步更新 OpenAPI 并通过测试。
- 前端在 `web/` 中执行 `pnpm typecheck` 与 `pnpm build`；所有资源本地打包，不使用 CDN。
