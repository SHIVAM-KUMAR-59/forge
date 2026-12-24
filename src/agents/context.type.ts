export const MAX_CONTEXT_TOKENS = 32_768

export const CONTEXT_TOKEN_BUDGET = {
  system: 3_000,
  repository: 1_000,
  conversation: 20_000,
  files: 6_000,
  reserved: 2_768,
} as const
