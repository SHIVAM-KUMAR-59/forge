export type LLMErrorCode =
  | 'AUTHENTICATION'
  | 'PERMISSION_DENIED'
  | 'INVALID_REQUEST'
  | 'NOT_FOUND'
  | 'RATE_LIMIT'
  | 'PROVIDER_ERROR'
  | 'CONNECTION_ERROR'
  | 'TIMEOUT'
  | 'EMPTY_RESPONSE'
  | 'UNKNOWN'

export class LLMError extends Error {
  constructor(readonly code: LLMErrorCode, message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'LLMError'
  }
}
