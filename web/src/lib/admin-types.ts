import type { Link } from "./api"

export interface LinkFormValues {
  url: string
  uniqueCode: string
  remark: string
  extendsStr: string
  isEnabled: boolean
  expiredAt: string | null
}

export type EditorState =
  | { mode: "create" }
  | { mode: "edit"; link: Link }
  | null

export interface LinkFilters {
  q?: string
  createdAtFrom?: string
  createdAtUntil?: string
  expiredAtFrom?: string
  expiredAtUntil?: string
}
