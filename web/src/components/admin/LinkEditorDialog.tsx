import { useEffect, useState, type FormEvent } from "react"
import Loader2 from "lucide-react/icons/loader-2"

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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { EditorState, LinkFormValues } from "@/lib/admin-types"
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/format"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

interface LinkFormState {
  url: string
  uniqueCode: string
  remark: string
  extendsStr: string
  isEnabled: boolean
  expiredAt: string
}

interface LinkEditorDialogProps {
  editor: EditorState
  pending: boolean
  error: string | null
  onClose: () => void
  onSubmit: (form: LinkFormValues) => void
}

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

function formFromLink(link: NonNullable<EditorState> & { mode: "edit" }): LinkFormState {
  return {
    url: link.link.url,
    uniqueCode: link.link.uniqueCode,
    remark: link.link.remark,
    extendsStr: link.link.extendsStr,
    isEnabled: link.link.isEnabled,
    expiredAt: toDateTimeLocal(link.link.expiredAt),
  }
}

function FieldLabel({
  htmlFor,
  children,
  tag,
}: {
  htmlFor?: string
  children: string
  tag?: string
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={htmlFor}>{children}</Label>
      {tag ? (
        <span
          className={cn(
            "rounded px-1.5 py-0.5 text-[11px] leading-none",
            tag === "必填" || tag === "Required"
              ? "bg-destructive/10 text-destructive"
              : "bg-muted text-muted-foreground",
          )}
        >
          {tag}
        </span>
      ) : null}
    </div>
  )
}

export function LinkEditorDialog({
  editor,
  pending,
  error,
  onClose,
  onSubmit,
}: LinkEditorDialogProps) {
  const { t } = useI18n()
  const [form, setForm] = useState<LinkFormState>(emptyForm)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!editor) return
    setForm(editor.mode === "edit" ? formFromLink(editor) : emptyForm())
    setLocalError(null)
  }, [editor])

  const isEdit = editor?.mode === "edit"

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.url.trim()) {
      setLocalError(t("urlRequired"))
      return
    }
    setLocalError(null)
    onSubmit({
      url: form.url.trim(),
      uniqueCode: form.uniqueCode.trim(),
      remark: form.remark,
      extendsStr: form.extendsStr,
      isEnabled: form.isEnabled,
      expiredAt: fromDateTimeLocal(form.expiredAt),
    })
  }

  return (
    <Dialog open={editor !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg gap-3">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("editLinkTitle") : t("createLinkTitle")}</DialogTitle>
          <DialogDescription className="sr-only">
            {isEdit ? t("editLinkDescription") : t("createLinkDescription")}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={handleSubmit}>
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="link-url" tag={t("required")}>
              {t("targetUrl")}
            </FieldLabel>
            <Input
              id="link-url"
              value={form.url}
              onChange={(event) =>
                setForm((current) => ({ ...current, url: event.target.value }))
              }
              placeholder={t("urlPlaceholder")}
              required
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="link-code" tag={t("optional")}>
              {t("customCode")}
            </FieldLabel>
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
              placeholder={t("customCodePlaceholder")}
            />
            <p className="text-xs text-muted-foreground">
              {isEdit ? t("customCodeHintEdit") : t("customCodeHintCreate")}
            </p>
          </div>
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="link-remark" tag={t("optional")}>
              {t("remark")}
            </FieldLabel>
            <Input
              id="link-remark"
              value={form.remark}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  remark: event.target.value,
                }))
              }
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="link-extends" tag={t("optional")}>
              {t("extendsField")}
            </FieldLabel>
            <Textarea
              id="link-extends"
              className="min-h-20"
              value={form.extendsStr}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  extendsStr: event.target.value,
                }))
              }
            />
          </div>
          <div className="flex items-center gap-2.5 py-1">
            <Switch
              id="link-enabled"
              checked={form.isEnabled}
              onCheckedChange={(checked) =>
                setForm((current) => ({ ...current, isEnabled: checked }))
              }
            />
            <Label htmlFor="link-enabled">{t("enableLabel")}</Label>
          </div>
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="link-expires" tag={t("optional")}>
              {t("expiresLocal")}
            </FieldLabel>
            <div className="flex items-center gap-2">
              <Input
                id="link-expires"
                type="datetime-local"
                value={form.expiredAt}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    expiredAt: event.target.value,
                  }))
                }
              />
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setForm((current) => ({ ...current, expiredAt: "" }))
                }
                disabled={!form.expiredAt}
              >
                {t("clearButton")}
              </Button>
            </div>
          </div>
          {localError || error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {localError ?? error}
            </p>
          ) : null}
          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={pending}
            >
              {t("cancelButton")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {t("saveButton")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
