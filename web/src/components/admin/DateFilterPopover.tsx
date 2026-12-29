import { useState } from "react"
import CalendarDays from "lucide-react/icons/calendar-days"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useI18n } from "@/lib/i18n"

interface DateFilterPopoverProps {
  label: string
  from: string
  until: string
  onApply: (from: string, until: string) => void
}

export function DateFilterPopover({
  label,
  from,
  until,
  onApply,
}: DateFilterPopoverProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [draftFrom, setDraftFrom] = useState(from)
  const [draftUntil, setDraftUntil] = useState(until)
  const active = Boolean(from || until)

  function handleOpenChange(next: boolean) {
    if (next) {
      setDraftFrom(from)
      setDraftUntil(until)
    }
    setOpen(next)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={
            active
              ? "border-primary/40 bg-primary/5 text-primary"
              : "bg-card"
          }
        >
          <CalendarDays />
          {label}
          {active ? <span className="size-1.5 rounded-full bg-primary" /> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <div className="grid gap-3">
          <p className="text-sm font-medium">{label}</p>
          <div className="grid gap-1.5">
            <Label htmlFor={`${label}-from`} className="text-xs text-muted-foreground">
              {t("startDate")}
            </Label>
            <Input
              id={`${label}-from`}
              type="date"
              value={draftFrom}
              onChange={(event) => setDraftFrom(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${label}-until`} className="text-xs text-muted-foreground">
              {t("endDate")}
            </Label>
            <Input
              id={`${label}-until`}
              type="date"
              value={draftUntil}
              onChange={(event) => setDraftUntil(event.target.value)}
            />
          </div>
          <Button
            type="button"
            className="w-full"
            onClick={() => {
              onApply(draftFrom, draftUntil)
              setOpen(false)
            }}
          >
            {t("applyFilters")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
