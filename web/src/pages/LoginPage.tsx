import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Loader2, LockKeyhole } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError, login } from "@/lib/api"
import { setToken } from "@/lib/auth"

export default function LoginPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!password) {
      setError("请输入管理密码")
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
          setError("服务端未配置 ADMIN_PASSWORD，密码登录已关闭")
        } else if (err.code === "RATE_LIMITED") {
          setError("登录失败次数过多，请稍后再试")
        } else if (err.code === "INVALID_CREDENTIALS") {
          setError("密码错误")
        } else {
          setError(err.message)
        }
      } else {
        setError("登录失败，请检查网络连接")
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <LockKeyhole className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">短链管理登录</h1>
            <p className="text-sm text-muted-foreground">使用 ADMIN_PASSWORD 登录</p>
          </div>
        </div>

        <form className="grid gap-4" onSubmit={handleSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="password">管理密码</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="输入管理密码"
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
            {pending ? "登录中..." : "登录"}
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
          <Link className="underline-offset-4 hover:text-foreground hover:underline" to="/docs">
            查看 API 文档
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
    </main>
  )
}
