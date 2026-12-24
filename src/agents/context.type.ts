export const MAX_CONTEXT_TOKENS = 32_768

export const CONTEXT_TOKEN_BUDGET = {
  system: 3_000,
  repository: 1_000,
  conversation: 20_000,
  files: 6_000,
  reserved: 2_768,
} as const

export type FilePriority = 1 | 2 | 3 | 4 | 5

export interface SelectedFile {
  path: string
  priority: FilePriority
  reason: string
  estimatedTokens: number
  content: string
}