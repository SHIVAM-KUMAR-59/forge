import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.mjs'
import { getMessages } from './conversation.js'
import { getCurrentRepositoryRoot } from '../repository/context.js'
import { estimateMessageTokens, estimateToolTokens } from './token-counter.js'
import { MAX_CONTEXT_TOKENS } from './context.type.js'
import { ContextLimitError } from '../errors/context.errors.js'
import { tools } from '../tools/registry.js'
import { displayMutedMessage } from '../cli/ui.js'

export const buildContext = (): ChatCompletionMessageParam[] => {
  const messages = [...getMessages()]
  const repositoryRoot = getCurrentRepositoryRoot()

  if (repositoryRoot) {
    messages.splice(1, 0, {
      role: 'system',
      content: `Repository context:
- Current repository root: ${repositoryRoot}
- The user is working inside this local repository.
- Use repository tools for file operations.
- All relative file paths are resolved from the repository root.`,
    })

    const estimatedTokens =
      estimateMessageTokens(messages) + estimateToolTokens(tools)

    displayMutedMessage(
      `Context usage: ${estimatedTokens}/${MAX_CONTEXT_TOKENS} tokens`,
    )

    if (estimatedTokens > MAX_CONTEXT_TOKENS) {
      throw new ContextLimitError(estimatedTokens, MAX_CONTEXT_TOKENS)
    }
  }
  return messages
}
