import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import BarChart3 from "lucide-react/icons/bar-chart-3"
import BookOpen from "lucide-react/icons/book-open"
import CalendarX from "lucide-react/icons/calendar-x"
import Check from "lucide-react/icons/check"
import ChevronDown from "lucide-react/icons/chevron-down"
import ChevronLeft from "lucide-react/icons/chevron-left"
import ChevronRight from "lucide-react/icons/chevron-right"
import Copy from "lucide-react/icons/copy"
import Download from "lucide-react/icons/download"
import Loader2 from "lucide-react/icons/loader-2"
import LogOut from "lucide-react/icons/log-out"
import Pencil from "lucide-react/icons/pencil"
import Plus from "lucide-react/icons/plus"
import QrCode from "lucide-react/icons/qr-code"
import RotateCcw from "lucide-react/icons/rotate-ccw"
import Search from "lucide-react/icons/search"
import Trash2 from "lucide-react/icons/trash-2"
import Upload from "lucide-react/icons/upload"
import X from "lucide-react/icons/x"

import { Brand } from "@/components/brand"
import { LanguageToggle } from "@/components/language-toggle"
import { ThemeToggle } from "@/components/theme-toggle"
import { DateFilterPopover } from "@/components/admin/DateFilterPopover"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import {
  createLink,
  deleteLink,
  listLinks,
  logout,
  updateLink,
  type CreateLinkRequest,
  type Link as ShortLink,
  type UpdateLinkRequest,
} from "@/lib/api"
import { clearToken } from "@/lib/auth"
import type {
  EditorState,
  LinkFilters,
  LinkFormValues,
} from "@/lib/admin-types"
import {
  formatDateTime,
  localDateEndExclusiveIso,
  localDateStartIso,
} from "@/lib/format"
import { errorMessage } from "@/lib/errors"
import { useI18n } from "@/lib/i18n"
import { exportLinks } from "@/lib/import-export"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10

const LinkEditorDialog = lazy(() =>
  import("@/components/admin/LinkEditorDialog").then((module) => ({
    default: module.LinkEditorDialog,
  })),
)
const QrDialog = lazy(() =>
  import("@/components/admin/QrDialog").then((module) => ({
    default: module.QrDialog,
  })),
)
const StatsDialog = lazy(() =>
  import("@/components/admin/StatsDialog").then((module) => ({
    default: module.StatsDialog,
  })),
)
const ImportDialog = lazy(() =>
  import("@/components/admin/ImportDialog").then((module) => ({
    default: module.ImportDialog,
  })),
)
const DeleteByTimeDialog = lazy(() =>
  import("@/components/admin/DeleteByTimeDialog").then((module) => ({
    default: module.DeleteByTimeDialog,
  })),
)

interface ActionMessage {
  kind: "success" | "error"
  text: string
}

async function runSequential<T>(
  items: T[],
  action: (item: T) => Promise<unknown>,
): Promise<number> {
  let done = 0
  for (const item of items) {
    await action(item)
    done++
  }
  return done
}

function SelectAllCheckbox({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean
  indeterminate: boolean
  onChange: (checked: boolean) => void
}) {
  const { t } = useI18n()
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={t("selectAllPage")}
      className="size-4 accent-primary"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
    />
  )
}

export default function AdminPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { t } = useI18n()

  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [createdFrom, setCreatedFrom] = useState("")
  const [createdUntil, setCreatedUntil] = useState("")
  const [expiredFrom, setExpiredFrom] = useState("")
  const [expiredUntil, setExpiredUntil] = useState("")
  const [appliedFilters, setAppliedFilters] = useState<LinkFilters>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const [editor, setEditor] = useState<EditorState>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    codes: string[]
    label: string
    isBatch: boolean
  } | null>(null)
  const [qrLink, setQrLink] = useState<ShortLink | null>(null)
  const [statsLink, setStatsLink] = useState<ShortLink | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [deleteByTimeOpen, setDeleteByTimeOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exporting, setExporting] = useState<"csv" | "json" | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [message, setMessage] = useState<ActionMessage | null>(null)

  const listQuery = useQuery({
    queryKey: ["links", page, appliedFilters],
    queryFn: () =>
      listLinks({
        page,
        limit: PAGE_SIZE,
        ...appliedFilters,
      }),
    retry: false,
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["links"] })

  const createMutation = useMutation({
    mutationFn: createLink,
    onSuccess: () => {
      setEditor(null)
      setPage(1)
      setMessage({ kind: "success", text: t("createSuccess") })
      void invalidate()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      uniqueCode,
      payload,
    }: {
      uniqueCode: string
      payload: UpdateLinkRequest
    }) => updateLink(uniqueCode, payload),
    onSuccess: () => {
      setEditor(null)
      setMessage({ kind: "success", text: t("updateSuccess") })
      void invalidate()
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ link, enabled }: { link: ShortLink; enabled: boolean }) =>
      updateLink(link.uniqueCode, { isEnabled: enabled }),
    onSuccess: (_data, variables) => {
      setMessage({
        kind: "success",
        text: variables.enabled
          ? t("enabledMessage", { code: variables.link.uniqueCode })
          : t("disabledMessage", { code: variables.link.uniqueCode }),
      })
      void invalidate()
    },
    onError: (error) => setMessage({ kind: "error", text: errorMessage(error, t) }),
  })

  const bulkStatusMutation = useMutation({
    mutationFn: ({ codes, enabled }: { codes: string[]; enabled: boolean }) =>
      runSequential(codes, (code) =>
        updateLink(code, { isEnabled: enabled }),
      ),
    onSuccess: (count, variables) => {
      setSelected(new Set())
      setMessage({
        kind: "success",
        text: variables.enabled
          ? t("bulkEnabledMessage", { count })
          : t("bulkDisabledMessage", { count }),
      })
      void invalidate()
    },
    onError: (error) => setMessage({ kind: "error", text: errorMessage(error, t) }),
  })

  const deleteMutation = useMutation({
    mutationFn: (codes: string[]) =>
      runSequential(codes, (code) => deleteLink(code)),
    onSuccess: (count, codes) => {
      setDeleteTarget(null)
      setSelected((current) => {
        const next = new Set(current)
        for (const code of codes) next.delete(code)
        return next
      })
      setMessage({
        kind: "success",
        text: t("deletedMessage", { count }),
      })
      void invalidate()
    },
    onError: (error) => {
      setDeleteTarget(null)
      setMessage({ kind: "error", text: errorMessage(error, t) })
      void invalidate()
    },
  })

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSettled: () => {
      clearToken()
      queryClient.clear()
      navigate("/admin/login", { replace: true })
    },
  })

  const total = listQuery.data?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const links = listQuery.data?.data ?? []

  useEffect(() => {
    if (listQuery.data && page > totalPages) {
      setPage(totalPages)
    }
  }, [listQuery.data, page, totalPages])

  useEffect(() => {
    setSelected(new Set())
  }, [page, appliedFilters])

  function buildFilters(
    cFrom = createdFrom,
    cUntil = createdUntil,
    eFrom = expiredFrom,
    eUntil = expiredUntil,
  ): LinkFilters {
    const next: LinkFilters = {}
    const q = searchInput.trim()
    if (q) next.q = q
    if (cFrom) next.createdAtFrom = localDateStartIso(cFrom) ?? undefined
    if (cUntil) next.createdAtUntil = localDateEndExclusiveIso(cUntil) ?? undefined
    if (eFrom) next.expiredAtFrom = localDateStartIso(eFrom) ?? undefined
    if (eUntil) next.expiredAtUntil = localDateEndExclusiveIso(eUntil) ?? undefined
    return next
  }

  function applyFilters() {
    setAppliedFilters(buildFilters())
    setPage(1)
  }

  function applyDateRange(
    kind: "created" | "expired",
    from: string,
    until: string,
  ) {
    if (kind === "created") {
      setCreatedFrom(from)
      setCreatedUntil(until)
      setAppliedFilters(buildFilters(from, until, expiredFrom, expiredUntil))
    } else {
      setExpiredFrom(from)
      setExpiredUntil(until)
      setAppliedFilters(buildFilters(createdFrom, createdUntil, from, until))
    }
    setPage(1)
  }

  function resetFilters() {
    setSearchInput("")
    setCreatedFrom("")
    setCreatedUntil("")
    setExpiredFrom("")
    setExpiredUntil("")
    setAppliedFilters({})
    setPage(1)
  }

  function openCreate() {
    createMutation.reset()
    setEditor({ mode: "create" })
  }

  function openEdit(link: ShortLink) {
    updateMutation.reset()
    setEditor({ mode: "edit", link })
  }

  function closeEditor() {
    if (createMutation.isPending || updateMutation.isPending) return
    setEditor(null)
  }

  function submitEditor(values: LinkFormValues) {
    if (editor?.mode === "edit") {
      updateMutation.mutate({
        uniqueCode: editor.link.uniqueCode,
        payload: {
          url: values.url,
          remark: values.remark,
          extendsStr: values.extendsStr,
          isEnabled: values.isEnabled,
          expiredAt: values.expiredAt,
        },
      })
      return
    }
    const payload: CreateLinkRequest = {
      url: values.url,
      remark: values.remark,
      extendsStr: values.extendsStr,
      isEnabled: values.isEnabled,
      expiredAt: values.expiredAt,
    }
    if (values.uniqueCode) payload.uniqueCode = values.uniqueCode
    createMutation.mutate(payload)
  }

  function openDelete(codes: string[], label: string) {
    setMessage(null)
    setDeleteTarget({ codes, label, isBatch: codes.length > 1 })
  }

  async function copyShortUrl(link: ShortLink) {
    try {
      await navigator.clipboard.writeText(link.shortUrl)
      setCopiedCode(link.uniqueCode)
      window.setTimeout(() => {
        setCopiedCode((current) =>
          current === link.uniqueCode ? null : current,
        )
      }, 1500)
    } catch {
      setMessage({ kind: "error", text: t("copyFailed") })
    }
  }

  async function handleExport(format: "csv" | "json") {
    if (exporting) return
    setExportOpen(false)
    setExporting(format)
    setMessage(null)
    try {
      const count = await exportLinks(appliedFilters, format)
      setMessage({ kind: "success", text: t("exportedMessage", { count }) })
    } catch (error) {
      setMessage({ kind: "error", text: errorMessage(error, t) })
    } finally {
      setExporting(null)
    }
  }

  function toggleSelected(code: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) next.add(code)
      else next.delete(code)
      return next
    })
  }

  function toggleAllPage(checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      for (const link of links) {
        if (checked) next.add(link.uniqueCode)
        else next.delete(link.uniqueCode)
      }
      return next
    })
  }

  const allSelected =
    links.length > 0 && links.every((link) => selected.has(link.uniqueCode))
  const someSelected =
    links.some((link) => selected.has(link.uniqueCode)) && !allSelected

  const editorError =
    editor?.mode === "edit"
      ? updateMutation.error
        ? errorMessage(updateMutation.error, t)
        : null
      : createMutation.error
        ? errorMessage(createMutation.error, t)
        : null

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card shadow-sm">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Brand />
          <nav className="flex items-center gap-2">
            <Button variant="ghost" className="text-muted-foreground" asChild>
              <Link to="/docs">
                <BookOpen />
                {t("navDocs")}
              </Link>
            </Button>
            <LanguageToggle />
            <ThemeToggle />
            <Button
              variant="outline"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              <LogOut />
              {t("navLogout")}
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1280px] gap-4 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold tracking-tight">{t("listTitle")}</h2>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              {t("totalCount", { count: total })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload />
              {t("importButton")}
            </Button>
            <Popover open={exportOpen} onOpenChange={setExportOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" disabled={exporting !== null}>
                  {exporting ? <Loader2 className="animate-spin" /> : <Download />}
                  {t("exportButton")}
                  <ChevronDown />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-40 p-1.5">
                <div className="grid">
                  <button
                    type="button"
                    className="flex items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
                    onClick={() => void handleExport("csv")}
                  >
                    {t("exportCsv")}
                  </button>
                  <button
                    type="button"
                    className="flex items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
                    onClick={() => void handleExport("json")}
                  >
                    {t("exportJson")}
                  </button>
                </div>
              </PopoverContent>
            </Popover>
            <Button
              variant="outline"
              className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setDeleteByTimeOpen(true)}
            >
              <CalendarX />
              {t("deleteByTimeButton")}
            </Button>
            <Button onClick={openCreate}>
              <Plus />
              {t("newLinkButton")}
            </Button>
          </div>
        </div>

        {message ? (
          <div
            role={message.kind === "error" ? "alert" : "status"}
            className={cn(
              "flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm",
              message.kind === "error"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300",
            )}
          >
            <span>{message.text}</span>
            <button
              type="button"
              aria-label={t("closeMessage")}
              onClick={() => setMessage(null)}
            >
              <X className="size-4" />
            </button>
          </div>
        ) : null}

        <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <form
            className="flex flex-wrap items-center gap-2 p-4"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault()
              applyFilters()
            }}
          >
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchLabel")}
              />
            </div>
            <DateFilterPopover
              label={t("createdTime")}
              from={createdFrom}
              until={createdUntil}
              onApply={(from, until) => applyDateRange("created", from, until)}
            />
            <DateFilterPopover
              label={t("expiredTime")}
              from={expiredFrom}
              until={expiredUntil}
              onApply={(from, until) => applyDateRange("expired", from, until)}
            />
            <Button type="submit">{t("queryButton")}</Button>
            <Button type="button" variant="ghost" onClick={resetFilters}>
              <RotateCcw />
              {t("resetButton")}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5">
            <label className="flex items-center gap-2 text-sm">
              <SelectAllCheckbox
                checked={allSelected}
                indeterminate={someSelected}
                onChange={toggleAllPage}
              />
              {t("selectAllPage")}
            </label>
            {selected.size > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                <span className="mr-1 text-muted-foreground">
                  {t("selectedCount", { count: selected.size })}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={bulkStatusMutation.isPending}
                  onClick={() =>
                    bulkStatusMutation.mutate({
                      codes: [...selected],
                      enabled: true,
                    })
                  }
                >
                  {t("bulkEnable")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={bulkStatusMutation.isPending}
                  onClick={() =>
                    bulkStatusMutation.mutate({
                      codes: [...selected],
                      enabled: false,
                    })
                  }
                >
                  {t("bulkDisable")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() =>
                    openDelete([...selected], t("selectedCount", { count: selected.size }))
                  }
                >
                  {t("bulkDelete")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(new Set())}
                >
                  {t("cancelSelection")}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="w-16 px-4 py-3 font-medium whitespace-nowrap">{t("columnSelect")}</th>
                  <th className="px-4 py-3 font-medium">{t("columnLink")}</th>
                  <th className="px-4 py-3 font-medium">{t("columnRemark")}</th>
                  <th className="px-4 py-3 font-medium">{t("columnStatus")}</th>
                  <th className="px-4 py-3 font-medium">{t("columnTime")}</th>
                  <th className="px-4 py-3 text-right font-medium">{t("columnActions")}</th>
                </tr>
              </thead>
              <tbody>
                {listQuery.isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      <Loader2 className="mx-auto mb-2 size-5 animate-spin" />
                      {t("loading")}
                    </td>
                  </tr>
                ) : listQuery.isError ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-destructive">
                      {errorMessage(listQuery.error, t)}
                    </td>
                  </tr>
                ) : links.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      {t("noData")}
                    </td>
                  </tr>
                ) : (
                  links.map((link) => {
                    const toggling =
                      toggleMutation.isPending &&
                      toggleMutation.variables?.link.uniqueCode ===
                        link.uniqueCode
                    return (
                      <tr
                        key={link.uniqueCode}
                        className="border-b last:border-b-0 hover:bg-muted/25"
                      >
                        <td className="px-4 py-3 align-top">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            aria-label={t("selectLinkAria", { code: link.uniqueCode })}
                            checked={selected.has(link.uniqueCode)}
                            onChange={(event) =>
                              toggleSelected(
                                link.uniqueCode,
                                event.target.checked,
                              )
                            }
                          />
                        </td>
                        <td className="max-w-[380px] px-4 py-3 align-top">
                          <div className="flex items-start gap-1.5">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={link.shortUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="truncate text-primary underline-offset-4 hover:underline"
                                >
                                  {link.shortUrl}
                                </a>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 shrink-0 text-muted-foreground"
                                  onClick={() => void copyShortUrl(link)}
                                  aria-label={t("copyLinkAria", { url: link.shortUrl })}
                                  title={t("copyShortLink")}
                                >
                                  {copiedCode === link.uniqueCode ? (
                                    <Check className="text-emerald-600" />
                                  ) : (
                                    <Copy />
                                  )}
                                </Button>
                              </div>
                              {copiedCode === link.uniqueCode ? (
                                <span className="text-xs text-emerald-600">
                                  {t("copied")}
                                </span>
                              ) : null}
                              <div
                                className="mt-0.5 truncate text-xs text-muted-foreground"
                                title={link.url}
                              >
                                {link.url}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="max-w-[180px] px-4 py-3 align-top">
                          <div className="break-words">{link.remark || "-"}</div>
                          {link.extendsStr ? (
                            <div className="mt-1 line-clamp-2 break-all text-xs text-muted-foreground">
                              {link.extendsStr}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={link.isEnabled}
                              disabled={toggling}
                              aria-label={t("toggleLinkAria", { code: link.uniqueCode })}
                              onCheckedChange={(checked) =>
                                toggleMutation.mutate({
                                  link,
                                  enabled: checked,
                                })
                              }
                            />
                            <span
                              className={cn(
                                "inline-flex rounded-md px-1.5 py-0.5 text-xs font-medium",
                                link.isEnabled
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                  : "bg-muted text-muted-foreground",
                              )}
                            >
                              {link.isEnabled ? t("statusEnabled") : t("statusDisabled")}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top text-xs">
                          <div>{t("createdAt", { time: formatDateTime(link.createdAt) })}</div>
                          <div className="mt-0.5 text-muted-foreground">
                            {link.expiredAt
                              ? t("expiresAt", { time: formatDateTime(link.expiredAt) })
                              : t("neverExpires")}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-center justify-end gap-0.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-muted-foreground"
                              onClick={() => setStatsLink(link)}
                              aria-label={t("statsViewAria", { code: link.uniqueCode })}
                              title={t("statsTitle")}
                            >
                              <BarChart3 />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-muted-foreground"
                              onClick={() => setQrLink(link)}
                              aria-label={t("qrLinkAria", { code: link.uniqueCode })}
                              title={t("qrTitle")}
                            >
                              <QrCode />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-muted-foreground"
                              onClick={() => openEdit(link)}
                              aria-label={t("editLinkAria", { code: link.uniqueCode })}
                              title={t("editLinkAria", { code: link.uniqueCode })}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-destructive hover:text-destructive"
                              onClick={() =>
                                openDelete([link.uniqueCode], link.shortUrl)
                              }
                              aria-label={t("deleteLinkAria", { code: link.uniqueCode })}
                              title={t("deleteLinkAria", { code: link.uniqueCode })}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
            <span className="text-muted-foreground">
              {t("pageOf", { page, total: totalPages })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || listQuery.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft />
                {t("prevPage")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || listQuery.isFetching}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
              >
                {t("nextPage")}
                <ChevronRight />
              </Button>
            </div>
          </div>
        </section>
      </main>

      {editor !== null ? (
        <Suspense fallback={null}>
          <LinkEditorDialog
            editor={editor}
            pending={createMutation.isPending || updateMutation.isPending}
            error={editorError}
            onClose={closeEditor}
            onSubmit={submitEditor}
          />
        </Suspense>
      ) : null}

      {qrLink !== null ? (
        <Suspense fallback={null}>
          <QrDialog link={qrLink} onClose={() => setQrLink(null)} />
        </Suspense>
      ) : null}

      {statsLink !== null ? (
        <Suspense fallback={null}>
          <StatsDialog link={statsLink} onClose={() => setStatsLink(null)} />
        </Suspense>
      ) : null}

      {importOpen ? (
        <Suspense fallback={null}>
          <ImportDialog
            open={true}
            onOpenChange={setImportOpen}
            onImported={() => {
              void invalidate()
            }}
          />
        </Suspense>
      ) : null}

      {deleteByTimeOpen ? (
        <Suspense fallback={null}>
          <DeleteByTimeDialog
            open={true}
            onOpenChange={setDeleteByTimeOpen}
            onDeleted={(count) => {
              if (count > 0) {
                setMessage({ kind: "success", text: t("deletedMessage", { count }) })
              }
              void invalidate()
            }}
          />
        </Suspense>
      ) : null}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeleteTarget(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {deleteTarget?.isBatch ? t("confirmBulkDeleteTitle") : t("confirmDeleteTitle")}
            </DialogTitle>
            <DialogDescription>
              {deleteTarget?.isBatch
                ? t("confirmBulkDeleteDescription", { count: deleteTarget.codes.length })
                : t("confirmDeleteDescription", { code: deleteTarget?.codes[0] ?? "" })}
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="break-all rounded-md border bg-muted/40 px-3 py-2 text-sm">
              {deleteTarget.label}
            </div>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              {t("cancelButton")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.codes)
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="animate-spin" />
              ) : null}
              {t("confirmDeleteButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
