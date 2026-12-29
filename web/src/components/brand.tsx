import { Link } from "react-router-dom"

import { useI18n } from "@/lib/i18n"

interface BrandProps {
  to?: string
  showBadge?: boolean
}

export function Brand({ to = "/admin", showBadge = true }: BrandProps) {
  const { t } = useI18n()
  return (
    <Link to={to} className="flex items-center gap-3 text-foreground no-underline">
      <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-600 shadow-sm">
        <span className="flex flex-col gap-1">
          <span className="block h-1 w-5 rounded-full bg-white" />
          <span className="block h-1 w-3.5 rounded-full bg-white" />
        </span>
      </span>
      <span className="flex items-center gap-2">
        <span className="text-xl font-bold tracking-tight">Short Url</span>
        {showBadge ? (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            {t("brandSubtitle")}
          </span>
        ) : null}
      </span>
    </Link>
  )
}
