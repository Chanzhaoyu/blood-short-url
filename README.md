> [!WARNING]
> 本项目处于早期 pre-alpha 阶段。API、配置、数据库结构和行为可能随时发生不兼容变更，尚未经过生产环境验证，请勿直接用于生产。

# Blood Short URL

Blood 编写的轻量短链服务：SQLite 持久化、LRU 跳转缓存、公开跳转、管理 API 与密码登录。管理后台与接口文档位于 `web/`，由独立 React 前端构建，后端只提供 API、跳转、登录和静态托管。

## 开发

需要 Blood 工具链（`package.lock` 锁定 `v0.0.26`）、Clang、Node.js 22+ 与 pnpm。

```sh
# 后端
cp .env.example .env        # 修改 SECRET_KEY；按需设置 ADMIN_PASSWORD
blood check
blood test
blood build --release blood_short_url.main -o release/short-url
./release/short-url init
./release/short-url

# 前端
cd web
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build                  # 输出到 web/dist/
pnpm gen:api                # openapi.json 变更后重新生成类型
pnpm dev                    # Vite 开发服务器，代理 /api 到 127.0.0.1:9031
```

`web/public/openapi.json` 是接口文档来源，需与后端路由保持一致；`blood test` 包含契约测试。前端资源全部本地打包，不使用 CDN。

## 配置

配置来自当前工作目录的 `.env`，示例见 `.env.example`。

| 键 | 说明 |
|---|---|
| `DATABASE_URL` | 必填，`file:<path>`；示例 `file:./data/short-url.db`，生产使用绝对路径 |
| `SECRET_KEY` | 必填，至少 16 位随机值；拒绝弱值与占位值 |
| `ADMIN_PASSWORD` | 可选，至少 12 位，不能等于 `SECRET_KEY`；未设置时密码登录关闭 |
| `WEB_DIR` | 可选，前端构建目录；目录内存在 `index.html` 时开放 `/admin`、`/admin/*`、`/docs`、`/assets/*`、`/openapi.json`，否则返回 404 |
| `DOMAIN` | 生成 `shortUrl` 的 origin，默认 `http://localhost:<PORT>` |
| `HOST` | 监听地址，默认 `127.0.0.1`；非生产仅允许 `127.0.0.1` 或 `localhost` |
| `PORT` | 监听端口，默认 `9031` |
| `CACHE_TTL` / `CACHE_MAX_KEYS` | 跳转缓存 TTL（秒，默认 `7200`，`0` 不限）与最大条目数（默认 `5000`） |
| `NODE_ENV` | 设为 `production` 时启用生产数据库约束 |

数据库初始化：

- `./short-url init` 幂等创建数据库、`Urls` 表与唯一索引，并自动创建父目录。
- 非生产环境正常启动会自动建库；生产环境必须先运行 `init`，且数据库文件必须存在。
- 仅支持第一版表结构，不执行迁移。

鉴权：管理接口接受 `Secret-key` 请求头或 `Authorization: Bearer <token>`。`POST /api/auth/login` 使用 `ADMIN_PASSWORD` 获取 8 小时令牌（仅存内存，重启失效）；`POST /api/auth/logout` 使其失效。连续登录失败 5 次/60 秒后限流返回 429。

## 部署

配置 `.env`（示例位于 `/var/lib/short-url`，`WEB_DIR` 指向 `web/dist` 部署目录）：

```sh
NODE_ENV=production
DATABASE_URL=file:/var/lib/short-url/short-url.db
SECRET_KEY=至少16位随机值
# ADMIN_PASSWORD=至少12位且不同于SECRET_KEY
DOMAIN=https://s.example.com
HOST=0.0.0.0
PORT=9031
WEB_DIR=/usr/local/share/short-url/web
```

初始化数据库（在 `.env` 所在目录执行）：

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

常用命令：`pm2 logs short-url`、`pm2 restart short-url`、`pm2 stop short-url`。

## 文档

- 管理后台：`/admin`，使用 `ADMIN_PASSWORD` 登录；令牌保存在 `sessionStorage`，收到 401 返回登录页。
- 接口文档：`/docs`（Scalar，按需加载）与 `/openapi.json`。
- 健康检查：`/health`，公开访问，SQLite 可用返回 200。
- 管理 API 位于 `/api/url/*`，登录接口为 `/api/auth/login` 与 `/api/auth/logout`，公开跳转为 `GET /{uniqueCode}`。

## 项目结构

```text
app.blood              # 路由、请求处理、启动、SQLite 初始化、静态托管
auth/                  # 配置加载、Secret-key 校验、内存会话与限流
url/                   # 缓存、短链存储、筛选分页、数据模型
web/                   # React 管理后台与文档前端
  public/openapi.json  # OpenAPI 来源
  src/                 # 页面、组件、API 客户端与生成类型
.env.example
```

## 许可证

[MIT](LICENSE)
