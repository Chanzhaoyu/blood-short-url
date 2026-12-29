import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import BarChart3 from "lucide-react/icons/bar-chart-3"
import Loader2 from "lucide-react/icons/loader-2"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { getLinkStats, type Link as ShortLink } from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import { formatDateTime } from "@/lib/format"
import { useI18n } from "@/lib/i18n"

interface StatsDialogProps {
  link: ShortLink | null
  onClose: () => void
}

export function StatsDialog({ link, onClose }: StatsDialogProps) {
  const { t } = useI18n()
  const [days, setDays] = useState<7 | 30>(30)

  useEffect(() => {
    if (link) setDays(30)
  }, [link])

  const query = useQuery({
    queryKey: ["stats", link?.uniqueCode, days],
    queryFn: () => getLinkStats(link!.uniqueCode, days),
    enabled: link !== null,
    retry: false,
  })

  const stats = query.data?.data
  const daily = stats?.daily ?? []
  const maxClicks = Math.max(1, ...daily.map((item) => item.clicks))

  return (
    <Dialog open={link !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="size-5 text-primary" />
            {t("statsTitle")}
          </DialogTitle>
          <DialogDescription className="break-all">
            {link?.shortUrl}
          </DialogDescription>
        </DialogHeader>

        <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-muted p-1">
          {([7, 30] as const).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={days === value ? "default" : "ghost"}
              onClick={() => setDays(value)}
            >
              {value === 7 ? t("statsLast7Days") : t("statsLast30Days")}
            </Button>
          ))}
        </div>

        {query.isLoading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {t("statsLoading")}
          </div>
        ) : query.isError || !stats ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {query.error ? errorMessage(query.error, t) : t("statsFailed")}
          </div>
        ) : (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  {t("statsTotalClicks")}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {stats.total}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  {t("statsUniqueVisitors")}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {stats.uniqueVisitors}
                </p>
              </div>
            </div>

            <section className="rounded-lg border p-4">
              <h3 className="mb-3 text-sm font-semibold">
                {t("statsDailyTitle")}
              </h3>
              <div className="flex h-40 items-end gap-1 border-b border-l px-1 pt-2">
                {daily.map((item) => {
                  const height =
                    item.clicks === 0
                      ? 0
                      : Math.max(4, Math.round((item.clicks / maxClicks) * 100))
                  const label = t("statsDayLabel", {
                    date: item.date,
                    count: item.clicks,
                  })
                  return (
                    <div
                      key={item.date}
                      className="group flex h-full min-w-0 flex-1 items-end"
                      title={label}
                      aria-label={label}
                    >
                      <div
                        className="w-full rounded-t bg-primary/75 transition-colors group-hover:bg-primary"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>{daily[0]?.date ?? ""}</span>
                <span>{daily[daily.length - 1]?.date ?? ""}</span>
              </div>
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer text-muted-foreground">
                  {t("statsDataTable")}
                </summary>
                <div className="mt-2 max-h-44 overflow-auto rounded border">
                  <table className="w-full text-left">
                    <thead className="bg-muted/40 text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5 font-medium">
                          {t("statsDateColumn")}
                        </th>
                        <th className="px-2 py-1.5 text-right font-medium">
                          {t("statsClicksColumn")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {daily.map((item) => (
                        <tr key={item.date} className="border-t">
                          <td className="px-2 py-1 font-mono">{item.date}</td>
                          <td className="px-2 py-1 text-right tabular-nums">
                            {item.clicks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-lg border p-4">
                <h3 className="mb-2 text-sm font-semibold">
                  {t("statsSourcesTitle")}
                </h3>
                {stats.sources.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("statsNoSources")}
                  </p>
                ) : (
                  <ul className="grid gap-1.5 text-sm">
                    {stats.sources.map((item) => (
                      <li
                        key={item.source}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{item.source}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {item.clicks}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="rounded-lg border p-4">
                <h3 className="mb-2 text-sm font-semibold">
                  {t("statsRecentTitle")}
                </h3>
                {stats.recent.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("statsNoRecent")}
                  </p>
                ) : (
                  <ul className="grid gap-1.5 text-sm">
                    {stats.recent.map((item, index) => (
                      <li
                        key={`${item.clickedAt}-${index}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate text-muted-foreground">
                          {item.source || t("statsDirect")}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums">
                          {formatDateTime(item.clickedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
