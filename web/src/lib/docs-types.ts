export interface JsonSchema {
  $ref?: string
  type?: string
  format?: string
  nullable?: boolean
  description?: string
  enum?: unknown[]
  default?: unknown
  minimum?: number
  maximum?: number
  minLength?: number
  maxLength?: number
  pattern?: string
  minProperties?: number
  items?: JsonSchema
  properties?: Record<string, JsonSchema>
  required?: string[]
}

export interface DocParameter {
  name: string
  in: string
  required?: boolean
  description?: string
  schema?: JsonSchema
}

export interface DocParameterRef {
  $ref: string
}

export type DocParameterOrRef = DocParameter | DocParameterRef

export interface DocRequestBody {
  required?: boolean
  description?: string
  content?: Record<string, { schema?: JsonSchema }>
}

export interface DocResponse {
  description?: string
  headers?: Record<string, { description?: string; schema?: JsonSchema }>
  content?: Record<string, { schema?: JsonSchema }>
}

export interface DocResponseRef {
  $ref: string
}

export type DocResponseOrRef = DocResponse | DocResponseRef

export interface DocOperation {
  summary?: string
  description?: string
  security?: Array<Record<string, string[]>>
  parameters?: DocParameterOrRef[]
  requestBody?: DocRequestBody
  responses?: Record<string, DocResponseOrRef>
}

export interface DocPathItem {
  parameters?: DocParameterOrRef[]
  get?: DocOperation
  post?: DocOperation
  put?: DocOperation
  patch?: DocOperation
  delete?: DocOperation
  options?: DocOperation
  head?: DocOperation
}

export interface DocSecurityScheme {
  type?: string
  in?: string
  name?: string
  scheme?: string
  description?: string
}

export interface DocDocument {
  openapi: string
  info: {
    title: string
    version?: string
    description?: string
  }
  servers?: Array<{ url: string; description?: string }>
  security?: Array<Record<string, string[]>>
  paths: Record<string, DocPathItem>
  components?: {
    securitySchemes?: Record<string, DocSecurityScheme>
    parameters?: Record<string, DocParameter>
    responses?: Record<string, DocResponse>
    schemas?: Record<string, JsonSchema>
  }
}
