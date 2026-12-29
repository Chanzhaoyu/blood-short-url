import { useEffect, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from "lucide-react"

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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  ApiError,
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

const PAGE_SIZE = 20

interface LinkFormState {
  url: string
  uniqueCode: string
  remark: string
  extendsStr: string
  isEnabled: boolean
  expiredAt: string
}

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; link: ShortLink }
  | null

function emptyForm(): LinkFormState {
  return {
    url: "",
    uniqueCode: "",
    remark: "",
    extendsStr: "",
    isEnabled: true,
    expiredAt: "",
  }
}

function formFromLink(link: ShortLink): LinkFormState {
  return {
    url: link.url,
    uniqueCode: link.uniqueCode,
    remark: link.remark,
    extendsStr: link.extendsStr,
    isEnabled: link.isEnabled,
    expiredAt: link.expiredAt ?? "",
  }
}

function formatTime(value: string | null | undefined): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString("zh-CN", { hour12: false })
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return "操作失败"
}

interface EditorDialogProps {
  editor: EditorState
  pending: boolean
  error: string | null
  onClose: () => void
  onSubmit: (form: LinkFormState) => void
}

function LinkEditorDialog({
  editor,
  pending,
  error,
  onClose,
  onSubmit,
}: EditorDialogProps) {
  const [form, setForm] = useState<LinkFormState>(emptyForm)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!editor) return
    setForm(editor.mode === "edit" ? formFromLink(editor.link) : emptyForm())
    setLocalError(null)
  }, [editor])

  const isEdit = editor?.mode === "edit"

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.url.trim()) {
      setLocalError("目标 URL 不能为空")
      return
    }
    setLocalError(null)
    onSubmit(form)
  }

  return (
    <Dialog open={editor !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "编辑短链" : "新建短链"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? `修改短码 ${editor?.mode === "edit" ? editor.link.uniqueCode : ""} 的信息`
              : "填写目标地址，短码留空会自动生成 6 位短码"}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="link-url">目标 URL</Label>
            <Input
              id="link-url"
              value={form.url}
              onChange={(event) =>
                setForm((current) => ({ ...current, url: event.target.value }))
              }
              placeholder="https://example.com/path"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="link-code">自定义短码</Label>
            <Input
              id="link-code"
              value={form.uniqueCode}
              disabled={isEdit}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  uniqueCode: event.target.value,
                }))
              }
              placeholder="留空自动生成"
            />
            {isEdit ? (
              <p className="text-xs text-muted-foreground">短码创建后不可修改</p>
            ) : null}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="link-remark">备注</Label>
            <Input
              id="link-remark"
              value={form.remark}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  remark: event.target.value,
                }))
              }
              placeholder="可选，最多 2000 字"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="link-extends">扩展信息</Label>
            <Textarea
              id="link-extends"
              value={form.extendsStr}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  extendsStr: event.target.value,
                }))
              }
              placeholder="可选，最多 10000 字"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="link-expires">到期时间</Label>
            <Input
              id="link-expires"
              value={form.expiredAt}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  expiredAt: event.target.value,
                }))
              }
              placeholder="ISO 时间或日期，留空永久有效"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={form.isEnabled}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isEnabled: event.target.checked,
                }))
              }
            />
            启用跳转
          </label>
          {localError || error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {localError ?? error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={pending}
            >
              取消
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {isEdit ? "保存" : "创建"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function AdminPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [q, setQ] = useState("")
  const [editor, setEditor] = useState<EditorState>(null)
  const [deleteTarget, setDeleteTarget] = useState<ShortLink | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: ["links", page, q],
    queryFn: () => listLinks({ page, limit: PAGE_SIZE, q }),
    retry: false,
  })

  const createMutation = useMutation({
    mutationFn: createLink,
    onSuccess: () => {
      setEditor(null)
      setPage(1)
      queryClient.invalidateQueries({ queryKey: ["links"] })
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
      queryClient.invalidateQueries({ queryKey: ["links"] })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ link }: { link: ShortLink }) =>
      updateLink(link.uniqueCode, { isEnabled: !link.isEnabled }),
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ["links"] })
    },
    onError: (error) => setActionError(errorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: (uniqueCode: string) => deleteLink(uniqueCode),
    onSuccess: () => {
      setDeleteTarget(null)
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ["links"] })
    },
    onError: (error) => setActionError(errorMessage(error)),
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

  function openCreate() {
    createMutation.reset()
    setActionError(null)
    setEditor({ mode: "create" })
  }

  function openEdit(link: ShortLink) {
    updateMutation.reset()
    setActionError(null)
    setEditor({ mode: "edit", link })
  }

  function closeEditor() {
    if (createMutation.isPending || updateMutation.isPending) return
    setEditor(null)
  }

  function submitForm(form: LinkFormState) {
    const expiredAt = form.expiredAt.trim() ? form.expiredAt.trim() : null
    if (editor?.mode === "edit") {
      updateMutation.mutate({
        uniqueCode: editor.link.uniqueCode,
        payload: {
          url: form.url.trim(),
          remark: form.remark,
          extendsStr: form.extendsStr,
          isEnabled: form.isEnabled,
          expiredAt,
        },
      })
      return
    }
    const payload: CreateLinkRequest = {
      url: form.url.trim(),
      remark: form.remark,
      extendsStr: form.extendsStr,
      isEnabled: form.isEnabled,
      expiredAt,
    }
    const code = form.uniqueCode.trim()
    if (code) {
      payload.uniqueCode = code
    }
    createMutation.mutate(payload)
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
      setActionError("复制失败，请手动复制短链")
    }
  }

  const editorError =
    editor?.mode === "edit"
      ? updateMutation.error
        ? errorMessage(updateMutation.error)
        : null
      : createMutation.error
        ? errorMessage(createMutation.error)
        : null

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">短链管理</h1>
            <p className="text-sm text-muted-foreground">
              搜索、创建和维护短链
            </p>
          </div>
          <nav className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/docs">API 文档</Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              <LogOut />
              退出登录
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form
            className="flex flex-1 flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              setPage(1)
              setQ(searchInput.trim())
            }}
          >
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-8"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="搜索 URL、短码或备注"
                aria-label="搜索短链"
              />
            </div>
            <Button type="submit" variant="outline">
              搜索
            </Button>
            {q ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setSearchInput("")
                  setQ("")
                  setPage(1)
                }}
              >
                <X />
                清除
              </Button>
            ) : null}
          </form>
          <Button onClick={openCreate}>
            <Plus />
            新建短链
          </Button>
        </div>

        {actionError ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <span>{actionError}</span>
            <button
              type="button"
              aria-label="关闭错误提示"
              onClick={() => setActionError(null)}
            >
              <X className="size-4" />
            </button>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-muted/60 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">短链</th>
                  <th className="px-4 py-3 font-medium">目标 URL</th>
                  <th className="px-4 py-3 font-medium">备注</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                  <th className="px-4 py-3 font-medium">创建时间</th>
                  <th className="px-4 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {listQuery.isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      <Loader2 className="mx-auto mb-2 size-5 animate-spin" />
                      加载中...
                    </td>
                  </tr>
                ) : listQuery.isError ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-destructive">
                      {errorMessage(listQuery.error)}
                    </td>
                  </tr>
                ) : links.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      {q ? "没有匹配的短链" : "还没有短链，点击“新建短链”创建"}
                    </td>
                  </tr>
                ) : (
                  links.map((link) => (
                    <tr key={link.uniqueCode} className="border-t align-top">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <a
                            href={link.shortUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="max-w-56 truncate font-medium underline-offset-4 hover:underline"
                          >
                            {link.shortUrl}
                          </a>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => copyShortUrl(link)}
                            aria-label={`复制短链 ${link.uniqueCode}`}
                            title="复制短链"
                          >
                            {copiedCode === link.uniqueCode ? (
                              <Check className="text-green-600" />
                            ) : (
                              <Copy />
                            )}
                          </Button>
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {link.uniqueCode}
                          {copiedCode === link.uniqueCode ? " · 已复制" : ""}
                        </div>
                      </td>
                      <td className="max-w-72 px-4 py-3">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="line-clamp-2 break-all text-blue-700 underline-offset-4 hover:underline"
                        >
                          {link.url}
                        </a>
                      </td>
                      <td className="max-w-48 px-4 py-3">
                        <div className="break-words">{link.remark || "-"}</div>
                        {link.extendsStr ? (
                          <div className="mt-1 line-clamp-2 break-all text-xs text-muted-foreground">
                            {link.extendsStr}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            link.isEnabled
                              ? "inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
                              : "inline-flex rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700"
                          }
                        >
                          {link.isEnabled ? "启用" : "停用"}
                        </span>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {link.expiredAt
                            ? `到期 ${formatTime(link.expiredAt)}`
                            : "永久有效"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {formatTime(link.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => openEdit(link)}
                            aria-label={`编辑 ${link.uniqueCode}`}
                            title="编辑"
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => toggleMutation.mutate({ link })}
                            disabled={toggleMutation.isPending}
                            aria-label={
                              link.isEnabled
                                ? `停用 ${link.uniqueCode}`
                                : `启用 ${link.uniqueCode}`
                            }
                            title={link.isEnabled ? "停用" : "启用"}
                          >
                            <Power />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:text-destructive"
                            onClick={() => {
                              setActionError(null)
                              setDeleteTarget(link)
                            }}
                            aria-label={`删除 ${link.uniqueCode}`}
                            title="删除"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
            <span className="text-muted-foreground">
              共 {total} 条，第 {page} / {totalPages} 页
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || listQuery.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft />
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || listQuery.isFetching}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
              >
                下一页
                <ChevronRight />
              </Button>
            </div>
          </div>
        </div>
      </main>

      <LinkEditorDialog
        editor={editor}
        pending={createMutation.isPending || updateMutation.isPending}
        error={editorError}
        onClose={closeEditor}
        onSubmit={submitForm}
      />

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeleteTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除短链</DialogTitle>
            <DialogDescription>
              删除后短码 {deleteTarget?.uniqueCode} 将立即停止跳转，且无法恢复。
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
              <span className="break-all">{deleteTarget.shortUrl}</span>
            </div>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.uniqueCode)
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? <Loader2 className="animate-spin" /> : null}
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
