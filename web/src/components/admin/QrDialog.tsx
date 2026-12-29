import { useEffect, useState } from "react"
import Download from "lucide-react/icons/download"
import QrCode from "lucide-react/icons/qr-code"
import QRCode from "qrcode"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Link as ShortLink } from "@/lib/api"
import { downloadBlob } from "@/lib/format"
import { useI18n } from "@/lib/i18n"

interface QrDialogProps {
  link: ShortLink | null
  onClose: () => void
}

export function QrDialog({ link, onClose }: QrDialogProps) {
  const { t } = useI18n()
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!link) return
    let cancelled = false
    setSvg(null)
    setError(null)
    QRCode.toString(link.shortUrl, {
      type: "svg",
      margin: 1,
      width: 260,
      errorCorrectionLevel: "M",
      color: { dark: "#111111", light: "#ffffff" },
    })
      .then((value) => {
        if (!cancelled) setSvg(value)
      })
      .catch(() => {
        if (!cancelled) setError(t("qrFailed"))
      })
    return () => {
      cancelled = true
    }
  }, [link, t])

  const dataUrl = svg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    : null

  return (
    <Dialog open={link !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            {t("qrTitle")}
          </DialogTitle>
          <DialogDescription className="break-all">{link?.shortUrl}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-64 items-center justify-center rounded-lg border bg-white p-4">
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt={link ? t("qrAlt", { code: link.uniqueCode }) : t("qrTitle")}
              className="size-60"
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("qrLoading")}</p>
          )}
        </div>
        <Button
          type="button"
          className="w-full"
          disabled={!svg || !link}
          onClick={() => {
            if (!svg || !link) return
            downloadBlob(
              `short-url-${link.uniqueCode}.svg`,
              new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
            )
          }}
        >
          <Download />
          {t("downloadSvg")}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
