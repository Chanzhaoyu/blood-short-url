> [!WARNING]
> 本项目处于早期 pre-alpha 阶段。API、配置、数据库结构和行为可能随时发生不兼容变更，尚未经过生产环境验证，请勿直接用于生产。

# Blood Short URL

用 Blood 编写的轻量短链服务：SQLite 持久化、LRU 跳转缓存、公开 302 跳转、管理 API、密码登录与点击统计。管理后台和接口文档位于 `web/`，由独立 React 前端构建，后端只提供 API、跳转、登录和静态托管。

## 开发

需要 Blood 工具链（`package.lock` 锁定 `v0.0.26`）、Clang、Node.js 22+ 与 pnpm。

```sh
# 后端（在仓库根目录执行，服务从当前工作目录读取 .env）
cp .env.example .env        # 修改 SECRET_KEY；按需设置 ADMIN_PASSWORD
blood run .                 # 编译并运行开发服务
blood run . -- init         # 需要显式初始化数据库时执行
blood check
blood test
blood lint

# 前端（另开终端）
cd web
pnpm install --frozen-lockfile
pnpm dev                    # Vite 开发服务器，代理 /api 到 127.0.0.1:9031
pnpm typecheck
pnpm build                  # 输出到 web/dist/，可由后端托管
pnpm gen:api                # openapi.json 变更后重新生成类型
```

`blood run` 的参数放在 `--` 之后；修改后端代码后重新执行，前端使用 Vite HMR。发布构建：

```sh
blood build --release blood_short_url.main -o release/short-url
cd web && pnpm build
```

`web/public/openapi.json` 是接口文档来源，需与后端路由保持一致；`blood test` 包含契约测试。前端资源全部本地打包，不使用 CDN；`/docs` 读取 `/openapi.json`，使用现有 UI 组件与 react-markdown 本地渲染，支持中英文切换。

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

- `short-url init`（或开发环境 `blood run . -- init`）幂等创建数据库、`Urls`/`Clicks` 表与索引，并自动创建父目录。
- 非生产环境正常启动会自动建库；生产环境必须先运行 `init`，且数据库文件必须存在。
- 仅支持当前第一版表结构，不执行迁移；生产环境缺少 `Urls` 或 `Clicks` 表时会拒绝启动。

鉴权：管理接口接受 `Secret-key` 请求头或 `Authorization: Bearer <token>`。`POST /api/auth/login` 使用 `ADMIN_PASSWORD` 获取 8 小时令牌（仅存内存，重启失效）；`POST /api/auth/logout` 使其失效。连续登录失败 5 次/60 秒后限流返回 429。

## 部署

发布产物为 `short-url` 二进制与 `web/dist/`，两者须由同一版本一起发布。配置 `.env`（示例位于 `/var/lib/short-url`，`WEB_DIR` 指向 `web/dist` 部署目录）：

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

常用命令：`pm2 logs short-url`、`pm2 restart short-url`、`pm2 stop short-url`。升级或回滚时同时替换二进制与前端目录并重启服务。

## 文档

- 首页：`/`，由后端直接返回极简状态页（显示英文状态“All systems operational”），不依赖 `WEB_DIR`。
- 管理后台：`/admin`，使用 `ADMIN_PASSWORD` 登录；令牌保存在 `sessionStorage`，收到 401 返回登录页；支持分页、搜索、日期筛选、创建、编辑、启停、批量操作、导入导出、按时间删除、二维码与点击统计；支持中英文切换。
- 接口文档：`/docs`（本地组件渲染，支持中英文切换）与 `/openapi.json`。
- 健康检查：`GET /health`，公开访问，SQLite 可用返回 200。
- 管理 API：`/api/url/*`；登录接口：`/api/auth/login`、`/api/auth/logout`；公开跳转：`GET /{uniqueCode}`。
- 点击统计：`GET /api/url/{uniqueCode}/stats?days=7|30` 返回总点击、独立访客近似值、每日点击、来源域名和最近点击。

`/admin`、`/api`、`/assets`、`/docs`、`/health`、`/openapi.json` 等为保留短码，不能用于创建短链。

## 项目结构

```text
app.blood              # 路由、请求处理、启动、SQLite 初始化、静态托管
auth/                  # 配置加载、Secret-key 校验、内存会话与限流
home/                  # 后端直出的首页状态页
url/                   # 缓存、短链存储、筛选分页、数据模型、点击统计
web/                   # React 管理后台与文档前端
  public/openapi.json  # OpenAPI 来源
  src/                 # 页面、组件、API 客户端、i18n 与生成类型
.env.example
package.blood
package.lock
AGENTS.md
```

## 许可证

[MIT](LICENSE)
