import { useEffect, useState } from "react"
import Monitor from "lucide-react/icons/monitor"
import Moon from "lucide-react/icons/moon"
import Sun from "lucide-react/icons/sun"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"
import {
  applyThemePreference,
  nextThemePreference,
  readThemePreference,
  saveThemePreference,
  type ThemePreference,
} from "@/lib/theme"

export function ThemeToggle() {
  const { t } = useI18n()
  const [preference, setPreference] = useState<ThemePreference>(() =>
    readThemePreference(),
  )

  useEffect(() => {
    applyThemePreference(preference)
    if (preference !== "system") return
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => applyThemePreference("system")
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [preference])

  const Icon =
    preference === "dark" ? Moon : preference === "light" ? Sun : Monitor
  const themeName =
    preference === "dark"
      ? t("themeDark")
      : preference === "light"
        ? t("themeLight")
        : t("themeSystem")

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={t("themeAria", { theme: themeName })}
      title={t("themeAria", { theme: themeName })}
      onClick={() => {
        const next = nextThemePreference(preference)
        saveThemePreference(next)
        setPreference(next)
      }}
    >
      <Icon />
    </Button>
  )
}
