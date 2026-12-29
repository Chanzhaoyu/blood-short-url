import { useEffect, useState } from "react"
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
import { deleteLink, listLinks } from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import { localDateStartIso } from "@/lib/format"
import { useI18n } from "@/lib/i18n"

interface DeleteByTimeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: (count: number) => void
}

type TimeType = "created" | "expired"

export function DeleteByTimeDialog({
  open,
  onOpenChange,
  onDeleted,
}: DeleteByTimeDialogProps) {
  const { t } = useI18n()
  const [timeType, setTimeType] = useState<TimeType>("created")
  const [date, setDate] = useState("")
  const [count, setCount] = useState<number | null>(null)
  const [counting, setCounting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleted, setDeleted] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTimeType("created")
    setDate("")
    setCount(null)
    setCounting(false)
    setDeleting(false)
    setDeleted(0)
    setError(null)
  }, [open])

  useEffect(() => {
    setCount(null)
    setError(null)
  }, [timeType, date])

  function filterFor(untilIso: string) {
    return timeType === "created"
      ? { createdAtUntil: untilIso }
      : { expiredAtUntil: untilIso }
  }

  async function queryCount() {
    const untilIso = localDateStartIso(date)
    if (!untilIso) return
    setCounting(true)
    setError(null)
    try {
      const response = await listLinks({
        ...filterFor(untilIso),
        page: 1,
        limit: 1,
      })
      setCount(response.count)
    } catch (err) {
      setError(errorMessage(err, t))
    } finally {
      setCounting(false)
    }
  }

  async function confirmDelete() {
    const untilIso = localDateStartIso(date)
    if (!untilIso || count === null || count === 0 || deleting) return
    setDeleting(true)
    setError(null)
    let total = 0
    try {
      while (true) {
        const response = await listLinks({
          ...filterFor(untilIso),
          page: 1,
          limit: 100,
        })
        if (response.data.length === 0) break
        for (const link of response.data) {
          await deleteLink(link.uniqueCode)
          total++
          setDeleted(total)
        }
      }
      onDeleted(total)
      onOpenChange(false)
    } catch (err) {
      onDeleted(total)
      setError(errorMessage(err, t))
    } finally {
      setDeleting(false)
    }
  }

  const label = timeType === "created" ? t("createdAtOption") : t("expiredAtOption")

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!deleting) onOpenChange(next)
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("deleteByTimeTitle")}</DialogTitle>
          <DialogDescription>
            {t("deleteByTimeDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="delete-time-type">{t("timeTypeLabel")}</Label>
            <select
              id="delete-time-type"
              className="flex h-9 w-full rounded-md border bg-card px-3 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={timeType}
              disabled={deleting}
              onChange={(event) => setTimeType(event.target.value as TimeType)}
            >
              <option value="created">{t("createdAtOption")}</option>
              <option value="expired">{t("expiredAtOption")}</option>
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="delete-time-date">{t("cutoffDateLabel")}</Label>
            <Input
              id="delete-time-date"
              type="date"
              value={date}
              disabled={deleting}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("deleteByTimeHint", { date: date || t("selectedDateFallback"), type: label })}
          </p>
          {count !== null ? (
            <p className="text-sm font-medium">
              {t("matchingCount", { count })}
              {deleting ? t("deletingProgress", { count: deleted }) : ""}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deleting}
          >
            {t("cancelButton")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void queryCount()}
            disabled={!date || counting || deleting}
          >
            {counting ? <Loader2 className="animate-spin" /> : null}
            {t("queryCount")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void confirmDelete()}
            disabled={count === null || count === 0 || deleting}
          >
            {deleting ? <Loader2 className="animate-spin" /> : null}
            {t("confirmDeleteButton")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
