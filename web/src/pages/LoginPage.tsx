import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import Loader2 from "lucide-react/icons/loader-2"
import LockKeyhole from "lucide-react/icons/lock-keyhole"

import { Brand } from "@/components/brand"
import { LanguageToggle } from "@/components/language-toggle"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError, login } from "@/lib/api"
import { setToken } from "@/lib/auth"
import { useI18n } from "@/lib/i18n"

export default function LoginPage() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!password) {
      setError(t("loginEmptyPassword"))
      return
    }
    setError(null)
    setPending(true)
    try {
      const result = await login(password)
      setToken(result.data.token)
      navigate("/admin", { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "AUTH_DISABLED") {
          setError(t("loginAuthDisabled"))
        } else if (err.code === "RATE_LIMITED") {
          setError(t("loginRateLimited"))
        } else if (err.code === "INVALID_CREDENTIALS") {
          setError(t("loginInvalidPassword"))
        } else {
          setError(err.message)
        }
      } else {
        setError(t("loginNetworkError"))
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col">
      <header className="border-b bg-card shadow-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-3 sm:px-6">
          <Brand />
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <LockKeyhole className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">{t("loginTitle")}</h1>
              <p className="text-sm text-muted-foreground">
                {t("loginSubtitle")}
              </p>
            </div>
          </div>

          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <Label htmlFor="password">{t("loginPasswordLabel")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("loginPasswordPlaceholder")}
              />
            </div>
            {error ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {pending ? t("loggingIn") : t("loginButton")}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
            <Link
              className="underline-offset-4 hover:text-foreground hover:underline"
              to="/docs"
            >
              {t("loginViewDocs")}
            </Link>
            <a
              className="underline-offset-4 hover:text-foreground hover:underline"
              href="/openapi.json"
              target="_blank"
              rel="noreferrer"
            >
              OpenAPI
            </a>
          </div>
        </div>
      </div>
    </main>
  )
}
