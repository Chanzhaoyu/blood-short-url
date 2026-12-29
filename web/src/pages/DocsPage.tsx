import { useQuery } from "@tanstack/react-query"
import type { Components } from "react-markdown"
import Markdown from "react-markdown"
import { Link } from "react-router-dom"
import BookOpen from "lucide-react/icons/book-open"
import Loader2 from "lucide-react/icons/loader-2"

import { LanguageToggle } from "@/components/language-toggle"
import { ThemeToggle } from "@/components/theme-toggle"
import { localizeDocText } from "@/lib/docs-i18n"
import type {
  DocDocument,
  DocOperation,
  DocParameter,
  DocParameterOrRef,
  DocPathItem,
  DocRequestBody,
  DocResponse,
  DocResponseOrRef,
  DocSecurityScheme,
  JsonSchema,
} from "@/lib/docs-types"
import { useI18n, type Locale, type Translate } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
] as const

type HttpMethod = (typeof HTTP_METHODS)[number]

const methodClass: Record<HttpMethod, string> = {
  get: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  post: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  put: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  patch: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  delete: "bg-red-500/10 text-red-700 dark:text-red-400",
  options: "bg-muted text-muted-foreground",
  head: "bg-muted text-muted-foreground",
}

interface OperationEntry {
  id: string
  path: string
  method: HttpMethod
  operation: DocOperation
  pathItem: DocPathItem
}

function slugifyPath(path: string): string {
  const slug = path.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
  return slug || "root"
}

function collectOperations(doc: DocDocument): OperationEntry[] {
  const entries: OperationEntry[] = []
  for (const [path, pathItem] of Object.entries(doc.paths)) {
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method]
      if (!operation) continue
      entries.push({
        id: `op-${method}-${slugifyPath(path)}`,
        path,
        method,
        operation,
        pathItem,
      })
    }
  }
  return entries
}

function resolvePointer<T>(doc: DocDocument, ref: string): T | undefined {
  if (!ref.startsWith("#/")) return undefined
  let current: unknown = doc
  for (const rawPart of ref.slice(2).split("/")) {
    const part = rawPart.replace(/~1/g, "/").replace(/~0/g, "~")
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return current as T
}

function refLastSegment(ref: string): string {
  const parts = ref.split("/")
  return parts[parts.length - 1] ?? ref
}

function resolveParameters(
  doc: DocDocument,
  list?: DocParameterOrRef[],
): DocParameter[] {
  if (!list) return []
  const result: DocParameter[] = []
  for (const item of list) {
    const parameter = "$ref" in item
      ? resolvePointer<DocParameter>(doc, item.$ref)
      : item
    if (parameter) result.push(parameter)
  }
  return result
}

function mergedParameters(
  doc: DocDocument,
  pathItem: DocPathItem,
  operation: DocOperation,
): DocParameter[] {
  const all = [
    ...resolveParameters(doc, pathItem.parameters),
    ...resolveParameters(doc, operation.parameters),
  ]
  const byKey = new Map<string, DocParameter>()
  for (const parameter of all) {
    byKey.set(`${parameter.in}:${parameter.name}`, parameter)
  }
  return [...byKey.values()]
}

function resolveResponse(
  doc: DocDocument,
  response: DocResponseOrRef,
): DocResponse | undefined {
  if ("$ref" in response) {
    return resolvePointer<DocResponse>(doc, response.$ref)
  }
  return response
}

function securityNameList(
  security: Array<Record<string, string[]>> | undefined,
): string[] {
  if (!security) return []
  const names: string[] = []
  for (const item of security) {
    for (const name of Object.keys(item)) {
      if (!names.includes(name)) names.push(name)
    }
  }
  return names
}

function statusClass(status: string): string {
  if (status.startsWith("2")) {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
  }
  if (status.startsWith("3")) {
    return "bg-sky-500/10 text-sky-700 dark:text-sky-400"
  }
  if (status.startsWith("4")) {
    return "bg-amber-500/10 text-amber-700 dark:text-amber-400"
  }
  if (status.startsWith("5")) {
    return "bg-red-500/10 text-red-700 dark:text-red-400"
  }
  return "bg-muted text-muted-foreground"
}

function schemaConstraints(schema: JsonSchema, t: Translate): string[] {
  const out: string[] = []
  if (schema.default !== undefined) {
    out.push(`${t("docsDefault")}: ${JSON.stringify(schema.default)}`)
  }
  if (schema.enum) {
    out.push(
      `${t("docsEnum")}: ${schema.enum.map((value) => JSON.stringify(value)).join(" | ")}`,
    )
  }
  if (schema.minimum !== undefined) out.push(`min: ${schema.minimum}`)
  if (schema.maximum !== undefined) out.push(`max: ${schema.maximum}`)
  if (schema.minLength !== undefined) out.push(`minLength: ${schema.minLength}`)
  if (schema.maxLength !== undefined) out.push(`maxLength: ${schema.maxLength}`)
  if (schema.pattern !== undefined) out.push(`pattern: ${schema.pattern}`)
  if (schema.minProperties !== undefined) {
    out.push(`minProperties: ${schema.minProperties}`)
  }
  if (schema.nullable) out.push("nullable")
  return out
}

const markdownComponents: Components = {
  p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-primary underline underline-offset-4 hover:opacity-80"
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-md bg-muted p-3 text-xs">
      {children}
    </pre>
  ),
  ul: ({ children }) => <ul className="my-1 list-disc pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-1 list-decimal pl-5">{children}</ol>,
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
}

function MarkdownText({ text }: { text?: string }) {
  if (!text) return null
  return (
    <div className="text-sm leading-6 text-muted-foreground">
      <Markdown components={markdownComponents}>{text}</Markdown>
    </div>
  )
}

function SchemaType({ schema }: { schema?: JsonSchema }) {
  if (!schema) {
    return <span className="font-mono text-xs text-muted-foreground">any</span>
  }
  if (schema.$ref) {
    const name = refLastSegment(schema.$ref)
    return (
      <a
        href={`#schema-${name}`}
        className="font-mono text-xs text-primary underline underline-offset-4 hover:opacity-80"
      >
        {name}
      </a>
    )
  }
  if (schema.type === "array") {
    return (
      <span className="font-mono text-xs">
        array&lt;
        <SchemaType schema={schema.items} />
        &gt;
      </span>
    )
  }
  return (
    <span className="font-mono text-xs">
      {schema.type ?? "any"}
      {schema.format ? (
        <span className="text-muted-foreground"> ({schema.format})</span>
      ) : null}
    </span>
  )
}

function SchemaDetails({ schema, t }: { schema?: JsonSchema; t: Translate }) {
  const constraints = schema ? schemaConstraints(schema, t) : []
  return (
    <div>
      <SchemaType schema={schema} />
      {constraints.length > 0 ? (
        <div className="mt-1 flex flex-wrap gap-1">
          {constraints.map((item) => (
            <span
              key={item}
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
            >
              {item}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function DocsNav({
  doc,
  operations,
}: {
  doc: DocDocument
  operations: OperationEntry[]
}) {
  const { locale, t } = useI18n()
  const schemaNames = Object.keys(doc.components?.schemas ?? {})
  return (
    <nav aria-label={t("docsSidebarLabel")} className="space-y-4 text-sm">
      <a
        href="#overview"
        className="block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {t("docsOverview")}
      </a>
      <div>
        <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("docsEndpoints")}
        </p>
        <ul className="space-y-0.5">
          {operations.map((entry) => (
            <li key={entry.id}>
              <a
                href={`#${entry.id}`}
                className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-muted"
              >
                <span
                  className={cn(
                    "mt-0.5 shrink-0 rounded px-1 py-0.5 font-mono text-[10px] font-semibold",
                    methodClass[entry.method],
                  )}
                >
                  {entry.method.toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-foreground">
                    {localizeDocText(locale, entry.operation.summary) ||
                      entry.path}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-muted-foreground">
                    {entry.path}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      {schemaNames.length > 0 ? (
        <div>
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("docsSchemas")}
          </p>
          <ul className="space-y-0.5">
            {schemaNames.map((name) => (
              <li key={name}>
                <a
                  href={`#schema-${name}`}
                  className="block rounded-md px-2 py-1 font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </nav>
  )
}

function ParameterTable({ params }: { params: DocParameter[] }) {
  const { locale, t } = useI18n()
  if (params.length === 0) return null
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">{t("docsParameters")}</h4>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">{t("docsName")}</th>
              <th className="px-3 py-2 font-medium">{t("docsIn")}</th>
              <th className="px-3 py-2 font-medium">{t("docsType")}</th>
              <th className="px-3 py-2 font-medium">
                {t("docsRequiredShort")}
              </th>
              <th className="px-3 py-2 font-medium">{t("docsDescription")}</th>
            </tr>
          </thead>
          <tbody>
            {params.map((param) => {
              const required = param.required ?? param.in === "path"
              return (
                <tr key={`${param.in}:${param.name}`} className="border-t">
                  <td className="px-3 py-2 align-top font-mono text-xs">
                    {param.name}
                  </td>
                  <td className="px-3 py-2 align-top text-xs text-muted-foreground">
                    {param.in}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <SchemaDetails schema={param.schema} t={t} />
                  </td>
                  <td className="px-3 py-2 align-top text-xs">
                    {required ? (
                      <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive">
                        {t("docsRequiredShort")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {t("optional")}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <MarkdownText
                      text={localizeDocText(locale, param.description)}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function RequestBodySection({ body }: { body: DocRequestBody }) {
  const { locale, t } = useI18n()
  const contentEntries = Object.entries(body.content ?? {})
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-semibold">{t("docsRequestBody")}</h4>
        {body.required ? (
          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">
            {t("docsRequiredShort")}
          </span>
        ) : null}
      </div>
      <MarkdownText text={localizeDocText(locale, body.description)} />
      {contentEntries.length > 0 ? (
        <div className="grid gap-2">
          {contentEntries.map(([mediaType, media]) => (
            <div
              key={mediaType}
              className="rounded-lg border bg-background/60 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                  {mediaType}
                </code>
                {media.schema ? (
                  <SchemaDetails schema={media.schema} t={t} />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}

function ResponsesSection({
  doc,
  responses,
}: {
  doc: DocDocument
  responses?: Record<string, DocResponseOrRef>
}) {
  const { locale, t } = useI18n()
  const entries = Object.entries(responses ?? {})
  if (entries.length === 0) return null
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">{t("docsResponses")}</h4>
      <div className="space-y-2">
        {entries.map(([status, raw]) => {
          const response = resolveResponse(doc, raw)
          if (!response) return null
          const contentEntries = Object.entries(response.content ?? {})
          const headerEntries = Object.entries(response.headers ?? {})
          return (
            <div
              key={status}
              className="rounded-lg border bg-background/60 p-3"
            >
              <div className="flex flex-wrap items-start gap-2">
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-xs font-semibold",
                    statusClass(status),
                  )}
                >
                  {status}
                </span>
                <div className="min-w-0 flex-1">
                  <MarkdownText
                    text={localizeDocText(locale, response.description)}
                  />
                </div>
              </div>
              {contentEntries.length > 0 ? (
                <div className="mt-2 grid gap-1.5">
                  {contentEntries.map(([mediaType, media]) => (
                    <div
                      key={mediaType}
                      className="flex flex-wrap items-center gap-2 text-xs"
                    >
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-muted-foreground">
                        {mediaType}
                      </code>
                      {media.schema ? (
                        <SchemaType schema={media.schema} />
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
              {headerEntries.length > 0 ? (
                <div className="mt-2">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    {t("docsResponseHeaders")}
                  </p>
                  <div className="grid gap-1">
                    {headerEntries.map(([name, header]) => (
                      <div
                        key={name}
                        className="flex flex-wrap items-baseline gap-2 text-xs"
                      >
                        <code className="font-mono font-semibold">{name}</code>
                        {header.schema ? (
                          <SchemaType schema={header.schema} />
                        ) : null}
                        <span className="text-muted-foreground">
                          {localizeDocText(locale, header.description)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function OperationCard({
  entry,
  doc,
}: {
  entry: OperationEntry
  doc: DocDocument
}) {
  const { locale, t } = useI18n()
  const { operation, pathItem } = entry
  const params = mergedParameters(doc, pathItem, operation)
  const securityNames = securityNameList(operation.security ?? doc.security)
  return (
    <article
      id={entry.id}
      className="scroll-mt-20 overflow-hidden rounded-xl border bg-card shadow-sm"
    >
      <header className="space-y-2 border-b bg-muted/30 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded px-1.5 py-0.5 font-mono text-xs font-semibold",
              methodClass[entry.method],
            )}
          >
            {entry.method.toUpperCase()}
          </span>
          <code className="break-all font-mono text-sm font-semibold">
            {entry.path}
          </code>
        </div>
        <h3 className="text-base font-semibold">
          {localizeDocText(locale, operation.summary) || entry.path}
        </h3>
        <MarkdownText text={localizeDocText(locale, operation.description)} />
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>{t("docsSecurity")}:</span>
          {securityNames.length === 0 ? (
            <span>{t("docsNoSecurity")}</span>
          ) : (
            securityNames.map((name) => (
              <a
                key={name}
                href="#authentication"
                className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground hover:bg-primary/10 hover:text-primary"
              >
                {name}
              </a>
            ))
          )}
        </div>
      </header>
      <div className="space-y-5 px-4 py-4 sm:px-5">
        <ParameterTable params={params} />
        {operation.requestBody ? (
          <RequestBodySection body={operation.requestBody} />
        ) : null}
        <ResponsesSection doc={doc} responses={operation.responses} />
      </div>
    </article>
  )
}

function SchemaCard({ name, schema }: { name: string; schema: JsonSchema }) {
  const { locale, t } = useI18n()
  const properties = Object.entries(schema.properties ?? {})
  const requiredSet = new Set(schema.required ?? [])
  return (
    <article
      id={`schema-${name}`}
      className="scroll-mt-20 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="font-mono text-base font-semibold">{name}</h3>
        {schema.type ? (
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            {schema.type}
          </span>
        ) : null}
        {schema.nullable ? (
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            nullable
          </span>
        ) : null}
      </header>
      <MarkdownText text={localizeDocText(locale, schema.description)} />
      {properties.length > 0 ? (
        <div className="mt-3 overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t("docsProperties")}</th>
                <th className="px-3 py-2 font-medium">{t("docsType")}</th>
                <th className="px-3 py-2 font-medium">
                  {t("docsDescription")}
                </th>
              </tr>
            </thead>
            <tbody>
              {properties.map(([propertyName, property]) => (
                <tr key={propertyName} className="border-t">
                  <td className="px-3 py-2 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <code className="font-mono text-xs">{propertyName}</code>
                      {requiredSet.has(propertyName) ? (
                        <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] text-destructive">
                          {t("docsRequiredShort")}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-2 align-top">
                    <SchemaDetails schema={property} t={t} />
                  </td>
                  <td className="px-3 py-2 align-top">
                    <MarkdownText
                      text={localizeDocText(locale, property.description)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-2">
          <SchemaDetails schema={schema} t={t} />
        </div>
      )}
    </article>
  )
}

function schemeMeta(scheme: DocSecurityScheme): string {
  const parts: string[] = []
  if (scheme.type) parts.push(scheme.type)
  if (scheme.in && scheme.name) parts.push(`${scheme.in}: ${scheme.name}`)
  if (scheme.scheme) parts.push(scheme.scheme)
  return parts.join(" · ")
}

function OverviewSection({ doc }: { doc: DocDocument }) {
  const { locale, t } = useI18n()
  const schemes = Object.entries(doc.components?.securitySchemes ?? {})
  const baseUrl = doc.servers?.[0]?.url ?? "/"
  return (
    <section
      id="overview"
      className="scroll-mt-20 space-y-5 rounded-xl border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {doc.info.title}
        </h1>
        <MarkdownText
          text={localizeDocText(locale, doc.info.description)}
        />
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-lg border bg-background/60 px-3 py-2">
          <div className="text-xs text-muted-foreground">
            {t("docsBaseUrl")}
          </div>
          <code className="font-mono text-xs">{baseUrl}</code>
        </div>
        {doc.info.version ? (
          <div className="rounded-lg border bg-background/60 px-3 py-2">
            <div className="text-xs text-muted-foreground">
              {t("docsVersion")}
            </div>
            <code className="font-mono text-xs">{doc.info.version}</code>
          </div>
        ) : null}
        <div className="rounded-lg border bg-background/60 px-3 py-2">
          <div className="text-xs text-muted-foreground">
            {t("docsOpenApiVersion")}
          </div>
          <code className="font-mono text-xs">{doc.openapi}</code>
        </div>
      </div>
      {schemes.length > 0 ? (
        <div id="authentication" className="scroll-mt-20 space-y-3">
          <h2 className="text-lg font-semibold">{t("docsAuthentication")}</h2>
          <p className="text-sm text-muted-foreground">{t("docsAuthHint")}</p>
          <div className="grid gap-2">
            {schemes.map(([name, scheme]) => {
              const meta = schemeMeta(scheme)
              return (
                <div
                  key={name}
                  className="rounded-lg border bg-background/60 p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-mono text-sm font-semibold">
                      {name}
                    </code>
                    {meta ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        {meta}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5">
                    <MarkdownText
                      text={localizeDocText(locale, scheme.description)}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
    </section>
  )
}

export default function DocsPage() {
  const { t } = useI18n()
  const {
    data: doc,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["openapi-document"],
    queryFn: async () => {
      const response = await fetch("/openapi.json", {
        headers: { Accept: "application/json" },
      })
      if (!response.ok) {
        throw new Error(`Failed to load OpenAPI document: ${response.status}`)
      }
      return (await response.json()) as DocDocument
    },
    staleTime: Infinity,
    retry: 1,
  })

  const operations = doc ? collectOperations(doc) : []
  const schemaEntries = doc
    ? Object.entries(doc.components?.schemas ?? {})
    : []

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b bg-card/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/docs"
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <BookOpen className="size-4 text-primary" />
              {t("docsTitle")}
            </Link>
            <a
              href="/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              openapi.json
            </a>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
            <Link
              to="/admin"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("docsAdminLink")}
            </Link>
          </div>
        </div>
      </header>
      {isPending ? (
        <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          {t("docsLoading")}
        </div>
      ) : isError || !doc ? (
        <div className="flex min-h-[60vh] items-center justify-center px-4 text-center text-sm text-destructive">
          {t("docsLoadFailed")}
        </div>
      ) : (
        <div className="mx-auto grid max-w-[1280px] items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <details className="rounded-xl border bg-card p-3 shadow-sm lg:hidden">
            <summary className="cursor-pointer text-sm font-medium">
              {t("docsCollapseNav")}
            </summary>
            <div className="mt-3">
              <DocsNav doc={doc} operations={operations} />
            </div>
          </details>
          <aside className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <DocsNav doc={doc} operations={operations} />
            </div>
          </aside>
          <main className="min-w-0 space-y-8">
            <OverviewSection doc={doc} />
            <section id="endpoints" className="scroll-mt-20 space-y-4">
              <h2 className="text-lg font-semibold">{t("docsEndpoints")}</h2>
              {operations.map((entry) => (
                <OperationCard key={entry.id} entry={entry} doc={doc} />
              ))}
            </section>
            {schemaEntries.length > 0 ? (
              <section id="schemas" className="scroll-mt-20 space-y-4">
                <h2 className="text-lg font-semibold">
                  {t("docsSchemas")}
                </h2>
                {schemaEntries.map(([name, schema]) => (
                  <SchemaCard key={name} name={name} schema={schema} />
                ))}
              </section>
            ) : null}
          </main>
        </div>
      )}
    </div>
  )
}
