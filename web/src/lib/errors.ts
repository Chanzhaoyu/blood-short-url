import { ApiError } from "./api"
import type { MessageKey, Translate } from "./i18n"

const codeKeys: Record<string, MessageKey> = {
  AUTH_REQUIRED: "errorAuthRequired",
  AUTH_DISABLED: "errorAuthDisabled",
  RATE_LIMITED: "errorRateLimited",
  INVALID_CREDENTIALS: "errorInvalidCredentials",
  CODE_TAKEN: "errorCodeTaken",
  RESERVED_CODE: "errorReservedCode",
  INVALID_CODE: "errorInvalidCode",
  INVALID_URL: "errorInvalidUrl",
  INVALID_DATE_RANGE: "errorInvalidDateRange",
  INVALID_QUERY: "errorInvalidQuery",
  NOT_FOUND: "errorNotFound",
  METHOD_NOT_ALLOWED: "errorMethodNotAllowed",
  INTERNAL_ERROR: "errorInternal",
  INVALID_REQUEST: "errorInvalidRequest",
  INVALID_FIELD: "errorInvalidField",
  NO_FIELDS_TO_UPDATE: "errorNoFields",
}

export function errorMessage(error: unknown, t: Translate): string {
  if (error instanceof ApiError) {
    const key = codeKeys[error.code]
    if (key) return t(key)
    return error.message || t("operationFailed")
  }
  if (error instanceof Error) return error.message || t("operationFailed")
  return t("operationFailed")
}
