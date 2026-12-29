import type { Locale } from "@/lib/i18n"

const zh: Record<string, string> = {
  "Short link redirect service with Secret-key or Bearer token protected management API.":
    "短链跳转服务，管理接口受 Secret-key 或 Bearer 令牌保护。",
  "Health check": "健康检查",
  "Service and SQLite are available": "服务与 SQLite 可用",
  "SQLite is unavailable": "SQLite 不可用",
  "Log in with ADMIN_PASSWORD": "使用 ADMIN_PASSWORD 登录",
  "Returns a random bearer token valid for 8 hours. Disabled with 503 when ADMIN_PASSWORD is not configured. Failed attempts are rate limited.":
    "返回随机 Bearer 令牌，有效期 8 小时；未配置 ADMIN_PASSWORD 时返回 503 禁用。连续失败会触发限流。",
  "Logged in": "登录成功",
  "Invalid password": "密码错误",
  "Too many failed login attempts": "登录失败次数过多",
  "Password login is not configured": "未配置密码登录",
  "Log out the current bearer token": "注销当前 Bearer 令牌",
  "Logged out": "已退出登录",
  "List short links": "分页查询短链",
  "ASCII case-insensitive literal search in url, shortUrl, uniqueCode, remark":
    "在 url、shortUrl、uniqueCode、remark 中进行 ASCII 大小写不敏感的字面搜索",
  "Inclusive ISO date or timestamp": "ISO 日期或时间戳（包含）",
  "Exclusive ISO date or timestamp": "ISO 日期或时间戳（不包含）",
  "1-based page; takes precedence over offset": "从 1 开始的页码，优先于 offset",
  "Paginated list": "分页短链列表",
  "Create a short link": "创建短链",
  "Created short link": "创建成功的短链",
  "Short code already taken": "短码已被占用",
  "Get a short link": "获取短链详情",
  "Short link": "短链信息",
  "Update a short link": "更新短链",
  "Updated short link": "更新后的短链",
  "Soft-delete and disable a short link": "软删除并停用短链",
  Deleted: "已删除",
  "Get a short link (alias)": "获取短链详情（别名）",
  "Update a short link (alias)": "更新短链（别名）",
  "Get click statistics for a short link": "获取短链点击统计",
  "Number of UTC days to include (7 or 30)": "统计的 UTC 天数（7 或 30）",
  "Click statistics": "点击统计",
  "Redirect to the target URL": "跳转到目标地址",
  Redirect: "重定向",
  "ASCII canonical target URL": "ASCII 规范化的目标地址",
  "Short link not found, disabled, deleted, or expired":
    "短链不存在、已停用、已删除或已过期",
  "Admin console SPA": "管理后台 SPA",
  "Admin console HTML; login is handled client-side against /api/auth/login":
    "管理后台 HTML；登录由前端调用 /api/auth/login 处理",
  "WEB_DIR or index.html is not available": "WEB_DIR 或 index.html 不可用",
  "Admin console client-side route": "管理后台前端路由",
  "Admin console HTML fallback": "管理后台 HTML 回退页",
  "Hashed frontend asset": "带哈希的前端静态资源",
  "Static asset": "静态资源",
  "Asset not found or WEB_DIR is not available": "资源不存在或 WEB_DIR 不可用",
  "OpenAPI document": "OpenAPI 文档",
  "OpenAPI 3.0.3 JSON": "OpenAPI 3.0.3 JSON",
  "WEB_DIR or openapi.json is not available":
    "WEB_DIR 或 openapi.json 不可用",
  "API documentation page": "API 文档页面",
  "Documentation HTML": "文档 HTML",
  "Exact SECRET_KEY value from the server .env file.":
    "服务端 .env 文件中的 SECRET_KEY 原值。",
  "Session token returned by POST /api/auth/login; valid for 8 hours and invalidated by POST /api/auth/logout.":
    "POST /api/auth/login 返回的会话令牌；有效期 8 小时，注销后失效。",
  "Short code; reserved words such as admin, api, assets, docs, health, and openapi.json are rejected.":
    "短码；admin、api、assets、docs、health、openapi.json 等保留字会被拒绝。",
  "Validation error": "参数校验错误",
  "Missing or invalid Secret-key header or bearer token":
    "缺少或无效的 Secret-key 请求头或 Bearer 令牌",
  "Short link not found": "短链不存在",
  "DOMAIN + '/' + uniqueCode": "DOMAIN + '/' + uniqueCode",
  "http or https target; non-ASCII domains and paths are normalized to ASCII":
    "http 或 https 目标地址；非 ASCII 域名与路径会规范化为 ASCII",
  "Optional 3-32 chars [A-Za-z0-9_-]; omitted or empty generates a 6-char Base62 code":
    "可选，3–32 位 [A-Za-z0-9_-]；省略或留空时生成 6 位 Base62 短码",
  "ISO timestamp/date with optional timezone; null or empty means never expires":
    "ISO 时间戳/日期，可带时区；null 或空表示永不过期",
  "ADMIN_PASSWORD value from the server .env file":
    "服务端 .env 文件中的 ADMIN_PASSWORD",
  "Opaque random bearer token": "随机、不透明的 Bearer 令牌",
}

export function localizeDocText(
  locale: Locale,
  text: string | undefined,
): string {
  if (!text) return ""
  return locale === "zh" ? (zh[text] ?? text) : text
}
