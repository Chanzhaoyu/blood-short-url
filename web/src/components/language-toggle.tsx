import Languages from "lucide-react/icons/languages"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"

export function LanguageToggle() {
  const { locale, toggleLocale, t } = useI18n()
  const label =
    locale === "zh" ? t("languageButtonEn") : t("languageButtonZh")
  const aria =
    locale === "zh" ? t("switchToEnglish") : t("switchToChinese")
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={aria}
      title={aria}
      onClick={toggleLocale}
    >
      <Languages />
      {label}
    </Button>
  )
}
