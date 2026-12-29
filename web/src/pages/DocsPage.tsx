import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { scalarStandaloneUrl } from "virtual:scalar-url"

import { LanguageToggle } from "@/components/language-toggle"
import { useI18n } from "@/lib/i18n"

interface ScalarInstance {
  destroy?: () => void
}

interface ScalarGlobal {
  createApiReference: (
    target: Element,
    configuration: Record<string, unknown>,
  ) => ScalarInstance
}

let scalarPromise: Promise<ScalarGlobal> | null = null

function loadScalar(): Promise<ScalarGlobal> {
  const existing = (window as unknown as { Scalar?: ScalarGlobal }).Scalar
  if (existing) return Promise.resolve(existing)
  if (!scalarPromise) {
    scalarPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = scalarStandaloneUrl
      script.async = true
      script.onload = () => {
        const loaded = (window as unknown as { Scalar?: ScalarGlobal }).Scalar
        if (loaded) {
          resolve(loaded)
        } else {
          scalarPromise = null
          reject(new Error("Scalar did not initialize"))
        }
      }
      script.onerror = () => {
        scalarPromise = null
        reject(new Error("Scalar script failed to load"))
      }
      document.head.appendChild(script)
    })
  }
  return scalarPromise
}

export default function DocsPage() {
  const { t } = useI18n()
  const containerRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let instance: ScalarInstance | null = null
    loadScalar()
      .then((Scalar) => {
        if (cancelled || !containerRef.current) return
        instance = Scalar.createApiReference(containerRef.current, {
          url: "/openapi.json",
          theme: "default",
          telemetry: false,
          showDeveloperTools: "never",
          hideClientButton: true,
          agent: { disabled: true },
        })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      instance?.destroy?.()
    }
  }, [])

  return (
    <main className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <Link to="/docs" className="text-sm font-semibold">
            {t("docsTitle")}
          </Link>
          <a
            href="/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            openapi.json
          </a>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Link
            to="/admin"
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("docsAdminLink")}
          </Link>
        </div>
      </header>
      {failed ? (
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-destructive">
          {t("docsLoadFailed")}
        </div>
      ) : (
        <div ref={containerRef} />
      )}
    </main>
  )
}
