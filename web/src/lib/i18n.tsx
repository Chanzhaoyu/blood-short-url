import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

export type Locale = "zh" | "en"
export type MessageVars = Record<string, string | number>

const zh = {
  brandSubtitle: "管理后台",
  docsTitle: "Short URL API 文档",
  docsAdminLink: "管理后台",
  docsLoading: "正在加载 API 文档...",
  docsLoadFailed: "文档加载失败，请刷新重试",
  docsSidebarLabel: "文档导航",
  docsOverview: "概览",
  docsEndpoints: "接口",
  docsSchemas: "数据结构",
  docsAuthentication: "鉴权方式",
  docsAuthHint: "受保护接口需要提供以下任意一种鉴权信息。",
  docsBaseUrl: "基础地址",
  docsVersion: "版本",
  docsOpenApiVersion: "OpenAPI 版本",
  docsSecurity: "鉴权",
  docsNoSecurity: "无需鉴权",
  docsParameters: "请求参数",
  docsRequestBody: "请求体",
  docsResponses: "响应",
  docsResponseHeaders: "响应头",
  docsProperties: "字段",
  docsType: "类型",
  docsDescription: "说明",
  docsDefault: "默认",
  docsEnum: "可选值",
  docsRequiredShort: "必填",
  docsName: "名称",
  docsIn: "位置",
  docsCollapseNav: "文档目录",

  navDocs: "接口文档",
  navLogout: "退出",
  switchToEnglish: "切换到英文",
  switchToChinese: "切换到中文",
  languageButtonEn: "EN",
  languageButtonZh: "中文",
  themeAria: "主题：{theme}",
  themeSystem: "跟随系统",
  themeLight: "浅色",
  themeDark: "深色",

  loginTitle: "短链管理登录",
  loginSubtitle: "使用 ADMIN_PASSWORD 登录",
  loginPasswordLabel: "管理密码",
  loginPasswordPlaceholder: "输入管理密码",
  loginButton: "登录",
  loggingIn: "登录中...",
  loginEmptyPassword: "请输入管理密码",
  loginAuthDisabled: "服务端未配置 ADMIN_PASSWORD，密码登录已关闭",
  loginRateLimited: "登录失败次数过多，请稍后再试",
  loginInvalidPassword: "密码错误",
  loginNetworkError: "登录失败，请检查网络连接",
  loginViewDocs: "查看 API 文档",

  listTitle: "短链列表",
  totalCount: "共 {count} 条",
  importButton: "导入",
  exportButton: "导出",
  exportCsv: "导出 CSV",
  exportJson: "导出 JSON",
  deleteByTimeButton: "按时间删除",
  newLinkButton: "新建短链",
  closeMessage: "关闭提示",

  searchPlaceholder: "搜索短链、目标地址或备注",
  searchLabel: "搜索",
  createdTime: "创建时间",
  expiredTime: "过期时间",
  startDate: "开始日期",
  endDate: "结束日期",
  applyFilters: "应用筛选",
  queryButton: "查询",
  resetButton: "重置",

  selectAllPage: "全选本页",
  selectedCount: "已选 {count} 项",
  bulkEnable: "批量启用",
  bulkDisable: "批量停用",
  bulkDelete: "批量删除",
  cancelSelection: "取消选择",

  columnSelect: "选择",
  columnLink: "短链 / 目标地址",
  columnRemark: "备注",
  columnStatus: "状态",
  columnTime: "创建 / 过期时间",
  columnActions: "操作",
  loading: "加载中...",
  noData: "暂无数据",
  statusEnabled: "已启用",
  statusDisabled: "已停用",
  createdAt: "创建 {time}",
  expiresAt: "过期 {time}",
  neverExpires: "永不过期",
  copied: "已复制",
  copyLinkAria: "复制 {url}",
  copyShortLink: "复制短链",
  copyFailed: "复制失败，请手动复制短链",
  selectLinkAria: "选择 {code}",
  toggleLinkAria: "启用 {code}",
  qrLinkAria: "查看 {code} 二维码",
  editLinkAria: "编辑 {code}",
  deleteLinkAria: "删除 {code}",
  prevPage: "上一页",
  nextPage: "下一页",
  pageOf: "第 {page} / {total} 页",

  createSuccess: "短链创建成功",
  updateSuccess: "短链已更新",
  enabledMessage: "已启用 {code}",
  disabledMessage: "已停用 {code}",
  bulkEnabledMessage: "已启用 {count} 条短链",
  bulkDisabledMessage: "已停用 {count} 条短链",
  deletedMessage: "已删除 {count} 条短链",
  exportedMessage: "已导出 {count} 条短链",
  operationFailed: "操作失败",

  editLinkTitle: "编辑短链",
  createLinkTitle: "新建短链",
  editLinkDescription: "修改短链信息",
  createLinkDescription: "创建新的短链",
  targetUrl: "目标地址",
  required: "必填",
  optional: "可选",
  urlPlaceholder: "https://",
  customCode: "自定义短码",
  customCodePlaceholder: "留空则随机生成",
  customCodeHintCreate:
    "可使用 3–32 位英文字母、数字、下划线或连字符，创建后不可修改",
  customCodeHintEdit: "短码创建后不可修改",
  remark: "备注",
  extendsField: "扩展字段",
  enableLabel: "启用",
  expiresLocal: "过期时间（本地）",
  clearButton: "清除",
  cancelButton: "取消",
  saveButton: "保存",
  urlRequired: "目标地址不能为空",

  qrTitle: "短链二维码",
  qrAlt: "短链 {code} 的二维码",
  qrLoading: "生成中...",
  qrFailed: "二维码生成失败",
  downloadSvg: "下载 SVG",

  importTitle: "批量导入",
  importDescription:
    "支持 CSV 或 JSON，单次最多 500 条。CSV 列名：url、uniqueCode、remark、extendsStr、isEnabled、expiredAt。",
  chooseFile: "选择文件",
  noFileSelected: "未选择任何文件",
  parsedCount: "已解析 {count} 条",
  importingProgress: "正在导入 {progress} / {total}...",
  importDone: "导入完成：成功 {success} 条，失败 {failed} 条",
  startImport: "开始导入",
  closeButton: "关闭",

  deleteByTimeTitle: "按时间批量删除",
  deleteByTimeDescription: "仅删除截止日期 00:00 之前的数据，删除后短链立即失效。",
  timeTypeLabel: "时间类型",
  createdAtOption: "创建时间",
  expiredAtOption: "过期时间",
  cutoffDateLabel: "截止日期",
  deleteByTimeHint:
    "仅删除本地时间 {date} 00:00 之前{type}匹配的短链。",
  selectedDateFallback: "所选日期",
  matchingCount: "匹配 {count} 条短链",
  deletingProgress: "，已删除 {count} 条...",
  queryCount: "查询数量",
  confirmDeleteButton: "确认删除",
  countQueryFailed: "查询失败",
  deleteFailed: "删除失败",

  confirmDeleteTitle: "确认删除短链",
  confirmBulkDeleteTitle: "确认批量删除",
  confirmDeleteDescription:
    "删除后短码 {code} 将立即停止跳转，且无法恢复。",
  confirmBulkDeleteDescription:
    "将删除选中的 {count} 条短链，删除后立即失效且无法恢复。",

  statsTitle: "点击统计",
  statsViewAria: "查看 {code} 点击统计",
  statsLast7Days: "最近 7 天",
  statsLast30Days: "最近 30 天",
  statsTotalClicks: "总点击",
  statsUniqueVisitors: "独立访客（近似）",
  statsDailyTitle: "每日点击",
  statsSourcesTitle: "来源域名",
  statsNoSources: "暂无来源数据",
  statsRecentTitle: "最近点击",
  statsNoRecent: "暂无点击记录",
  statsDirect: "直接访问",
  statsLoading: "加载统计...",
  statsFailed: "统计加载失败",
  statsDayLabel: "{date}：{count} 次",
  statsDataTable: "查看每日数据表",
  statsDateColumn: "日期",
  statsClicksColumn: "点击",

  errorAuthRequired: "请先登录或提供有效的 Secret-key",
  errorAuthDisabled: "服务端未开启密码登录",
  errorRateLimited: "操作过于频繁，请稍后再试",
  errorInvalidCredentials: "密码错误",
  errorCodeTaken: "短码已被占用",
  errorReservedCode: "短码为保留字",
  errorInvalidCode: "短码格式无效，需为 3–32 位字母、数字、下划线或连字符",
  errorInvalidUrl: "目标地址无效，仅支持 http/https",
  errorInvalidDateRange: "开始时间必须早于结束时间",
  errorInvalidQuery: "查询参数无效",
  errorNotFound: "短链不存在",
  errorMethodNotAllowed: "请求方法不被允许",
  errorInternal: "服务器内部错误",
  errorInvalidRequest: "请求内容无效",
  errorInvalidField: "字段内容无效",
  errorNoFields: "至少提供一个可更新字段",

  importEmpty: "文件内容为空",
  importJsonParse: "JSON 解析失败",
  importJsonArray: "JSON 需为对象数组",
  importJsonObject: "JSON 每项必须是对象",
  importCsvRows: "CSV 需要表头和至少一行数据",
  importCsvUrl: "CSV 表头缺少 url 列",
  importNoRows: "没有可导入的数据",
  importTooMany: "单次最多导入 500 条",
  importMissingUrl: "第 {row} 条缺少 url",
  importInvalidEnabled: "无效的 isEnabled 值：{value}",
  importRowError: "第 {row} 条：{detail}",
  exportFailed: "导出失败",
} as const

export type MessageKey = keyof typeof zh

const en: Record<MessageKey, string> = {
  brandSubtitle: "Admin",
  docsTitle: "Short URL API Docs",
  docsAdminLink: "Admin console",
  docsLoading: "Loading API documentation...",
  docsLoadFailed: "Failed to load documentation. Try refreshing.",
  docsSidebarLabel: "Documentation navigation",
  docsOverview: "Overview",
  docsEndpoints: "Endpoints",
  docsSchemas: "Schemas",
  docsAuthentication: "Authentication",
  docsAuthHint:
    "Protected endpoints accept any one of the authentication methods below.",
  docsBaseUrl: "Base URL",
  docsVersion: "Version",
  docsOpenApiVersion: "OpenAPI version",
  docsSecurity: "Security",
  docsNoSecurity: "No authentication",
  docsParameters: "Parameters",
  docsRequestBody: "Request body",
  docsResponses: "Responses",
  docsResponseHeaders: "Response headers",
  docsProperties: "Fields",
  docsType: "Type",
  docsDescription: "Description",
  docsDefault: "Default",
  docsEnum: "Allowed values",
  docsRequiredShort: "Required",
  docsName: "Name",
  docsIn: "In",
  docsCollapseNav: "Documentation menu",

  navDocs: "API Docs",
  navLogout: "Log out",
  switchToEnglish: "Switch to English",
  switchToChinese: "Switch to Chinese",
  languageButtonEn: "EN",
  languageButtonZh: "中文",
  themeAria: "Theme: {theme}",
  themeSystem: "System",
  themeLight: "Light",
  themeDark: "Dark",

  loginTitle: "Short URL Admin Login",
  loginSubtitle: "Sign in with ADMIN_PASSWORD",
  loginPasswordLabel: "Admin password",
  loginPasswordPlaceholder: "Enter admin password",
  loginButton: "Sign in",
  loggingIn: "Signing in...",
  loginEmptyPassword: "Enter the admin password",
  loginAuthDisabled: "ADMIN_PASSWORD is not configured; password login is disabled",
  loginRateLimited: "Too many failed attempts. Try again later.",
  loginInvalidPassword: "Incorrect password",
  loginNetworkError: "Login failed. Check your network connection.",
  loginViewDocs: "View API documentation",

  listTitle: "Short Links",
  totalCount: "{count} items",
  importButton: "Import",
  exportButton: "Export",
  exportCsv: "Export CSV",
  exportJson: "Export JSON",
  deleteByTimeButton: "Delete by time",
  newLinkButton: "New short link",
  closeMessage: "Dismiss message",

  searchPlaceholder: "Search short link, target URL, or remark",
  searchLabel: "Search",
  createdTime: "Created",
  expiredTime: "Expires",
  startDate: "Start date",
  endDate: "End date",
  applyFilters: "Apply",
  queryButton: "Search",
  resetButton: "Reset",

  selectAllPage: "Select page",
  selectedCount: "{count} selected",
  bulkEnable: "Enable selected",
  bulkDisable: "Disable selected",
  bulkDelete: "Delete selected",
  cancelSelection: "Clear selection",

  columnSelect: "Select",
  columnLink: "Short link / Target URL",
  columnRemark: "Remark",
  columnStatus: "Status",
  columnTime: "Created / Expires",
  columnActions: "Actions",
  loading: "Loading...",
  noData: "No data",
  statusEnabled: "Enabled",
  statusDisabled: "Disabled",
  createdAt: "Created {time}",
  expiresAt: "Expires {time}",
  neverExpires: "Never expires",
  copied: "Copied",
  copyLinkAria: "Copy {url}",
  copyShortLink: "Copy short link",
  copyFailed: "Copy failed. Copy the short link manually.",
  selectLinkAria: "Select {code}",
  toggleLinkAria: "Enable {code}",
  qrLinkAria: "View QR code for {code}",
  editLinkAria: "Edit {code}",
  deleteLinkAria: "Delete {code}",
  prevPage: "Previous",
  nextPage: "Next",
  pageOf: "Page {page} of {total}",

  createSuccess: "Short link created",
  updateSuccess: "Short link updated",
  enabledMessage: "Enabled {code}",
  disabledMessage: "Disabled {code}",
  bulkEnabledMessage: "Enabled {count} short links",
  bulkDisabledMessage: "Disabled {count} short links",
  deletedMessage: "Deleted {count} short links",
  exportedMessage: "Exported {count} short links",
  operationFailed: "Operation failed",

  editLinkTitle: "Edit short link",
  createLinkTitle: "New short link",
  editLinkDescription: "Update short link details",
  createLinkDescription: "Create a new short link",
  targetUrl: "Target URL",
  required: "Required",
  optional: "Optional",
  urlPlaceholder: "https://",
  customCode: "Custom code",
  customCodePlaceholder: "Leave empty for a random code",
  customCodeHintCreate:
    "Use 3–32 letters, numbers, underscores, or hyphens. It cannot be changed later.",
  customCodeHintEdit: "Short code cannot be changed after creation",
  remark: "Remark",
  extendsField: "Extra fields",
  enableLabel: "Enabled",
  expiresLocal: "Expires at (local)",
  clearButton: "Clear",
  cancelButton: "Cancel",
  saveButton: "Save",
  urlRequired: "Target URL is required",

  qrTitle: "Short link QR code",
  qrAlt: "QR code for short link {code}",
  qrLoading: "Generating...",
  qrFailed: "Failed to generate QR code",
  downloadSvg: "Download SVG",

  importTitle: "Batch import",
  importDescription:
    "Supports CSV or JSON, up to 500 rows per import. CSV columns: url, uniqueCode, remark, extendsStr, isEnabled, expiredAt.",
  chooseFile: "Choose file",
  noFileSelected: "No file selected",
  parsedCount: "{count} rows parsed",
  importingProgress: "Importing {progress} / {total}...",
  importDone: "Import finished: {success} succeeded, {failed} failed",
  startImport: "Start import",
  closeButton: "Close",

  deleteByTimeTitle: "Delete by time",
  deleteByTimeDescription:
    "Deletes only data before 00:00 on the cutoff date. Deleted links stop working immediately.",
  timeTypeLabel: "Time type",
  createdAtOption: "Created time",
  expiredAtOption: "Expiration time",
  cutoffDateLabel: "Cutoff date",
  deleteByTimeHint:
    "Only deletes links matching {type} before local {date} 00:00.",
  selectedDateFallback: "the selected date",
  matchingCount: "{count} matching short links",
  deletingProgress: ", {count} deleted...",
  queryCount: "Count matches",
  confirmDeleteButton: "Delete",
  countQueryFailed: "Failed to query count",
  deleteFailed: "Delete failed",

  confirmDeleteTitle: "Confirm deletion",
  confirmBulkDeleteTitle: "Confirm bulk deletion",
  confirmDeleteDescription:
    "Code {code} will stop redirecting immediately and cannot be restored.",
  confirmBulkDeleteDescription:
    "The {count} selected short links will stop working immediately and cannot be restored.",

  statsTitle: "Click statistics",
  statsViewAria: "View click statistics for {code}",
  statsLast7Days: "Last 7 days",
  statsLast30Days: "Last 30 days",
  statsTotalClicks: "Total clicks",
  statsUniqueVisitors: "Unique visitors (approx.)",
  statsDailyTitle: "Daily clicks",
  statsSourcesTitle: "Source domains",
  statsNoSources: "No source data",
  statsRecentTitle: "Recent clicks",
  statsNoRecent: "No recent clicks",
  statsDirect: "Direct",
  statsLoading: "Loading statistics...",
  statsFailed: "Failed to load statistics",
  statsDayLabel: "{date}: {count}",
  statsDataTable: "View daily data table",
  statsDateColumn: "Date",
  statsClicksColumn: "Clicks",

  errorAuthRequired: "Please sign in or provide a valid Secret-key",
  errorAuthDisabled: "Password login is disabled on the server",
  errorRateLimited: "Too many requests. Try again later.",
  errorInvalidCredentials: "Incorrect password",
  errorCodeTaken: "Short code is already taken",
  errorReservedCode: "Short code is reserved",
  errorInvalidCode: "Invalid code. Use 3–32 letters, numbers, underscores, or hyphens.",
  errorInvalidUrl: "Invalid URL. Only http/https is supported.",
  errorInvalidDateRange: "Start time must be earlier than end time",
  errorInvalidQuery: "Invalid query parameters",
  errorNotFound: "Short link not found",
  errorMethodNotAllowed: "Method not allowed",
  errorInternal: "Internal server error",
  errorInvalidRequest: "Invalid request",
  errorInvalidField: "Invalid field value",
  errorNoFields: "Provide at least one field to update",

  importEmpty: "File is empty",
  importJsonParse: "Invalid JSON",
  importJsonArray: "JSON must be an array of objects",
  importJsonObject: "Each JSON item must be an object",
  importCsvRows: "CSV requires a header and at least one data row",
  importCsvUrl: "CSV header is missing the url column",
  importNoRows: "No rows to import",
  importTooMany: "Up to 500 rows per import",
  importMissingUrl: "Row {row} is missing url",
  importInvalidEnabled: "Invalid isEnabled value: {value}",
  importRowError: "Row {row}: {detail}",
  exportFailed: "Export failed",
}

const messages: Record<Locale, Record<MessageKey, string>> = { zh, en }
const LOCALE_KEY = "short-url-admin-locale"

export type Translate = (key: MessageKey, vars?: MessageVars) => string

interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  toggleLocale: () => void
  t: Translate
}

const I18nContext = createContext<I18nContextValue | null>(null)

function readLocale(): Locale {
  const stored = localStorage.getItem(LOCALE_KEY)
  return stored === "en" ? "en" : "zh"
}

function formatMessage(template: string, vars?: MessageVars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  )
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => readLocale())

  useEffect(() => {
    try {
      localStorage.setItem(LOCALE_KEY, locale)
    } catch {
      // Ignore storage failures.
    }
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en"
  }, [locale])

  const setLocale = useCallback((next: Locale) => setLocaleState(next), [])
  const toggleLocale = useCallback(
    () => setLocaleState((current) => (current === "zh" ? "en" : "zh")),
    [],
  )
  const t = useCallback<Translate>(
    (key, vars) => formatMessage(messages[locale][key], vars),
    [locale],
  )

  const value = useMemo(
    () => ({ locale, setLocale, toggleLocale, t }),
    [locale, setLocale, toggleLocale, t],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext)
  if (!context) throw new Error("useI18n must be used inside I18nProvider")
  return context
}
