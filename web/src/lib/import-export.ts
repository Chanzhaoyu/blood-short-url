import { listLinks, type CreateLinkRequest, type Link } from "./api"
import { downloadText, timestampSuffix } from "./format"
import type { LinkFilters } from "./admin-types"
import type { Translate } from "./i18n"

export const IMPORT_FIELDS = [
  "url",
  "uniqueCode",
  "remark",
  "extendsStr",
  "isEnabled",
  "expiredAt",
] as const

export interface ImportRow {
  url: string
  uniqueCode?: string
  remark?: string
  extendsStr?: string
  isEnabled?: boolean
  expiredAt?: string | null
}

function parseCsv(text: string): string[][] {
  const source = text.replace(/^\ufeff/, "")
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"' && field.length === 0) {
      inQuotes = true
    } else if (ch === ",") {
      row.push(field)
      field = ""
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && source[i + 1] === "\n") i++
      row.push(field)
      field = ""
      if (row.some((cell) => cell.trim() !== "")) rows.push(row)
      row = []
    } else {
      field += ch
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    if (row.some((cell) => cell.trim() !== "")) rows.push(row)
  }
  return rows
}

function parseEnabled(value: unknown, fallback: boolean, t: Translate): boolean {
  if (value === undefined || value === null || value === "") return fallback
  if (typeof value === "boolean") return value
  if (typeof value === "number") return value !== 0
  const text = String(value).trim().toLowerCase()
  if (["true", "1", "yes", "y", "是"].includes(text)) return true
  if (["false", "0", "no", "n", "否"].includes(text)) return false
  throw new Error(t("importInvalidEnabled", { value: String(value) }))
}

function textValue(value: unknown): string {
  return value === undefined || value === null ? "" : String(value).trim()
}

function normalizeRow(raw: Record<string, unknown>, index: number, t: Translate): ImportRow {
  const url = textValue(raw.url)
  if (!url) throw new Error(t("importMissingUrl", { row: index }))
  const enabledValue = raw.isEnabled
  const expires = textValue(raw.expiredAt)
  const row: ImportRow = {
    url,
    uniqueCode: textValue(raw.uniqueCode),
    remark: textValue(raw.remark),
    extendsStr: textValue(raw.extendsStr),
    isEnabled: parseEnabled(enabledValue, true, t),
    expiredAt: expires || null,
  }
  return row
}

export function parseImportText(text: string, fileName: string, t: Translate): ImportRow[] {
  const trimmed = text.replace(/^\ufeff/, "").trim()
  if (!trimmed) throw new Error(t("importEmpty"))
  let rawRows: Record<string, unknown>[]
  if (fileName.toLowerCase().endsWith(".json") || trimmed.startsWith("[")) {
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      throw new Error(t("importJsonParse"))
    }
    const list = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === "object" &&
          Array.isArray((parsed as { data?: unknown }).data)
        ? (parsed as { data: unknown[] }).data
        : null
    if (!list) throw new Error(t("importJsonArray"))
    rawRows = list.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(t("importJsonObject"))
      }
      return item as Record<string, unknown>
    })
  } else {
    const table = parseCsv(text)
    if (table.length < 2) throw new Error(t("importCsvRows"))
    const header = table[0].map((cell) => cell.trim())
    if (!header.includes("url")) throw new Error(t("importCsvUrl"))
    rawRows = table.slice(1).map((cells) => {
      const item: Record<string, unknown> = {}
      header.forEach((name, idx) => {
        item[name] = cells[idx] ?? ""
      })
      return item
    })
  }
  if (rawRows.length === 0) throw new Error(t("importNoRows"))
  if (rawRows.length > 500) throw new Error(t("importTooMany"))
  const rows: ImportRow[] = []
  for (let i = 0; i < rawRows.length; i++) {
    try {
      rows.push(normalizeRow(rawRows[i], i + 1, t))
    } catch (error) {
      const detail = error instanceof Error ? error.message : t("operationFailed")
      throw new Error(t("importRowError", { row: i + 1, detail }))
    }
  }
  return rows
}

export function toCreatePayload(row: ImportRow): CreateLinkRequest {
  const payload: CreateLinkRequest = {
    url: row.url,
    remark: row.remark ?? "",
    extendsStr: row.extendsStr ?? "",
    isEnabled: row.isEnabled ?? true,
    expiredAt: row.expiredAt ?? null,
  }
  if (row.uniqueCode?.trim()) {
    payload.uniqueCode = row.uniqueCode.trim()
  }
  return payload
}

async function fetchAllFiltered(filters: LinkFilters): Promise<Link[]> {
  const all: Link[] = []
  let page = 1
  while (true) {
    const response = await listLinks({ ...filters, page, limit: 100 })
    all.push(...response.data)
    if (
      response.data.length === 0 ||
      all.length >= response.count ||
      page >= Math.ceil(response.count / 100)
    ) {
      break
    }
    page++
  }
  return all
}

function csvCell(value: string | boolean | null): string {
  const text = value === null ? "" : String(value)
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

export async function exportLinks(
  filters: LinkFilters,
  format: "csv" | "json",
): Promise<number> {
  const links = await fetchAllFiltered(filters)
  if (format === "json") {
    const rows = links.map((link) => ({
      url: link.url,
      uniqueCode: link.uniqueCode,
      remark: link.remark,
      extendsStr: link.extendsStr,
      isEnabled: link.isEnabled,
      expiredAt: link.expiredAt,
    }))
    downloadText(
      `short-url-export-${timestampSuffix()}.json`,
      JSON.stringify(rows, null, 2),
      "application/json;charset=utf-8",
    )
  } else {
    const header = IMPORT_FIELDS.join(",")
    const lines = links.map((link) =>
      [
        link.url,
        link.uniqueCode,
        link.remark,
        link.extendsStr,
        link.isEnabled ? "true" : "false",
        link.expiredAt ?? "",
      ]
        .map((value) => csvCell(value))
        .join(","),
    )
    downloadText(
      `short-url-export-${timestampSuffix()}.csv`,
      [header, ...lines].join("\r\n"),
      "text/csv;charset=utf-8",
    )
  }
  return links.length
}
