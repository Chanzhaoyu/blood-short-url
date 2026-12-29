import { lazy, Suspense } from "react"
import { Link } from "react-router-dom"

const ApiReference = lazy(async () => {
  await import("@scalar/api-reference-react/style.css")
  const module = await import("@scalar/api-reference-react")
  return { default: module.ApiReferenceReact }
})

export default function DocsPage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <Link to="/docs" className="text-sm font-semibold">
            Short URL API 文档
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
        <Link
          to="/admin"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          管理后台
        </Link>
      </header>
      <Suspense
        fallback={
          <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
            正在加载 API 文档...
          </div>
        }
      >
        <ApiReference
          configuration={{
            url: "/openapi.json",
            theme: "default",
            telemetry: false,
            showDeveloperTools: "never",
            hideClientButton: true,
            agent: { disabled: true },
          }}
        />
      </Suspense>
    </main>
  )
}
