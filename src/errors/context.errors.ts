export class ContextLimitError extends Error {
  public readonly estimatedTokens: number
  public readonly maxTokens: number

  constructor(estimatedTokens: number, maxTokens: number) {
    super(
      `Context limit exceeded. Estimated tokens: ${estimatedTokens}, maximum allowed: ${maxTokens}.`,
    )

    this.name = 'ContextLimitError'
    this.estimatedTokens = estimatedTokens
    this.maxTokens = maxTokens
  }
}