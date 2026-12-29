import { useEffect, useState } from "react"
import FileUp from "lucide-react/icons/file-up"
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
import { createLink } from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import { useI18n } from "@/lib/i18n"
import type { ImportRow } from "@/lib/import-export"
import {
  parseImportText,
  toCreatePayload,
} from "@/lib/import-export"

interface ImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: () => void
}

interface ImportResult {
  success: number
  failed: number
  errors: string[]
}

export function ImportDialog({
  open,
  onOpenChange,
  onImported,
}: ImportDialogProps) {
  const { t } = useI18n()
  const [fileName, setFileName] = useState("")
  const [rows, setRows] = useState<ImportRow[]>([])
  const [parseError, setParseError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ImportResult | null>(null)

  useEffect(() => {
    if (!open) return
    setFileName("")
    setRows([])
    setParseError(null)
    setImporting(false)
    setProgress(0)
    setResult(null)
  }, [open])

  async function handleFile(file: File | undefined) {
    setParseError(null)
    setRows([])
    setResult(null)
    if (!file) {
      setFileName("")
      return
    }
    setFileName(file.name)
    try {
      const text = await file.text()
      const parsed = parseImportText(text, file.name, t)
      setRows(parsed)
    } catch (error) {
      setParseError(error instanceof Error ? error.message : t("operationFailed"))
    }
  }

  async function handleImport() {
    if (rows.length === 0 || importing) return
    setImporting(true)
    setProgress(0)
    setResult(null)
    let success = 0
    const errors: string[] = []
    for (let i = 0; i < rows.length; i++) {
      try {
        await createLink(toCreatePayload(rows[i]))
        success++
      } catch (error) {
        if (errors.length < 5) {
          errors.push(t("importRowError", { row: i + 1, detail: errorMessage(error, t) }))
        }
      }
      setProgress(i + 1)
    }
    setResult({ success, failed: rows.length - success, errors })
    setImporting(false)
    onImported()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!importing) onOpenChange(next)
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("importTitle")}</DialogTitle>
          <DialogDescription>
            {t("importDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-muted">
              <FileUp className="size-4" />
              <span>{t("chooseFile")}</span>
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="sr-only"
                disabled={importing}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  void handleFile(file)
                  event.target.value = ""
                }}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              {fileName || t("noFileSelected")}
              {rows.length > 0 ? ` · ${t("parsedCount", { count: rows.length })}` : ""}
            </p>
          </div>
          {parseError ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {parseError}
            </p>
          ) : null}
          {importing ? (
            <p className="text-sm text-muted-foreground">
              {t("importingProgress", { progress, total: rows.length })}
            </p>
          ) : null}
          {result ? (
            <div
              role="status"
              className="rounded-md border bg-muted/40 px-3 py-2 text-sm"
            >
              <p>
                {t("importDone", { success: result.success, failed: result.failed })}
              </p>
              {result.errors.length > 0 ? (
                <ul className="mt-1 list-disc pl-4 text-xs text-destructive">
                  {result.errors.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={importing}
          >
            {result ? t("closeButton") : t("cancelButton")}
          </Button>
          <Button
            type="button"
            onClick={() => void handleImport()}
            disabled={rows.length === 0 || importing}
          >
            {importing ? <Loader2 className="animate-spin" /> : null}
            {t("startImport")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
