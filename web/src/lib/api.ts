import { clearToken, getToken } from "@/lib/auth"
import type { components } from "@/types/api"

export type Link = components["schemas"]["Link"]
export type ErrorBody = components["schemas"]["Error"]
export type SuccessList = components["schemas"]["SuccessList"]
export type SuccessLink = components["schemas"]["SuccessLink"]
export type SuccessLogin = components["schemas"]["SuccessLogin"]
export type SuccessNull = components["schemas"]["SuccessNull"]
export type LinkStats = components["schemas"]["LinkStats"]
export type SuccessStats = components["schemas"]["SuccessStats"]
export type CreateLinkRequest = components["schemas"]["CreateLinkRequest"]
export type UpdateLinkRequest = components["schemas"]["UpdateLinkRequest"]

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  auth?: boolean
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<T> {
  const useAuth = options.auth !== false
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }
  if (useAuth) {
    const token = getToken()
    if (token) {
      headers.set("Authorization", `Bearer ${token}`)
    }
  }

  const response = await fetch(path, { ...init, headers })
  const text = await response.text()
  let body: unknown = null
  if (text.length > 0) {
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
  }

  if (!response.ok) {
    const errorBody =
      body && typeof body === "object" ? (body as Partial<ErrorBody>) : null
    const code = errorBody?.code ?? "HTTP_ERROR"
    const message =
      errorBody?.msg ?? `Request failed with status ${response.status}`
    if (response.status === 401 && useAuth) {
      clearToken()
      if (window.location.pathname !== "/admin/login") {
        window.location.assign("/admin/login")
      }
    }
    throw new ApiError(response.status, code, message)
  }

  return body as T
}

export async function login(password: string): Promise<SuccessLogin> {
  return request<SuccessLogin>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ password }),
    },
    { auth: false },
  )
}

export async function logout(): Promise<SuccessNull> {
  return request<SuccessNull>("/api/auth/logout", { method: "POST" })
}

export interface PageQuery {
  page: number
  limit: number
  q?: string
  createdAtFrom?: string
  createdAtUntil?: string
  expiredAtFrom?: string
  expiredAtUntil?: string
}

export async function listLinks(query: PageQuery): Promise<SuccessList> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })
  const q = query.q?.trim()
  if (q) {
    params.set("q", q)
  }
  for (const key of [
    "createdAtFrom",
    "createdAtUntil",
    "expiredAtFrom",
    "expiredAtUntil",
  ] as const) {
    const value = query[key]?.trim()
    if (value) {
      params.set(key, value)
    }
  }
  return request<SuccessList>(`/api/url/page?${params.toString()}`)
}

export async function createLink(
  payload: CreateLinkRequest,
): Promise<SuccessLink> {
  return request<SuccessLink>("/api/url/shorten", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function updateLink(
  uniqueCode: string,
  payload: UpdateLinkRequest,
): Promise<SuccessLink> {
  return request<SuccessLink>(
    `/api/url/${encodeURIComponent(uniqueCode)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  )
}

export async function deleteLink(uniqueCode: string): Promise<SuccessNull> {
  return request<SuccessNull>(
    `/api/url/${encodeURIComponent(uniqueCode)}`,
    { method: "DELETE" },
  )
}

export async function getLinkStats(
  uniqueCode: string,
  days: 7 | 30,
): Promise<SuccessStats> {
  return request<SuccessStats>(
    `/api/url/${encodeURIComponent(uniqueCode)}/stats?days=${days}`,
  )
}
