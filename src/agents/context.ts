import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.mjs'

import { getMessages } from './conversation.js'
import {
  getRelevantPaths,
  selectFiles,
} from './file-selector.js'

import {
  estimateMessageTokens,
  estimateToolTokens,
} from './token-counter.js'

import { getCurrentRepositoryRoot } from '../repository/context.js'
import { listFilesTool } from '../tools/list-files.js'
import { readFileTool } from '../tools/read-file.js'
import { tools } from '../tools/registry.js'

import { MAX_CONTEXT_TOKENS } from './context.type.js'
import { ContextLimitError } from '../errors/context.errors.js'

export const buildContext = async (
  userPrompt: string,
): Promise<ChatCompletionMessageParam[]> => {
  const messages = [...getMessages()]

  messages.push({
    role: 'user',
    content: userPrompt,
  })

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

    try {
      // Discover paths without reading file contents.
      const fileListing = await listFilesTool('', true)

      const candidatePaths = fileListing
        .split('\n')
        .map((path) => path.trim())
        .filter((path) => path.length > 0)

      // Filter filenames before reading their contents.
      const relevantPaths = getRelevantPaths(
        userPrompt,
        candidatePaths,
      )

      // Read only relevant files.
      const candidates = await Promise.all(
        relevantPaths.map(async (path) => {
          try {
            const content = await readFileTool(path)

            return { path, content }
          } catch {
            return null
          }
        }),
      )

      const selectedFiles = selectFiles(
        userPrompt,
        candidates.filter(
          (file): file is { path: string; content: string } =>
            file !== null,
        ),
      )

      if (selectedFiles.length > 0) {
        const fileContext = selectedFiles
          .map(
            (file) => `File: ${file.path}
Priority: ${file.priority}
Reason: ${file.reason}

Content:
${file.content}`,
          )
          .join('\n\n---\n\n')

        messages.splice(2, 0, {
          role: 'system',
          content: `Relevant repository files:\n\n${fileContext}`,
        })
      }
    } catch (error) {
      console.error('File context selection failed:', error)
    }
  }

  const estimatedTokens =
    estimateMessageTokens(messages) + estimateToolTokens(tools)

  console.log(
    `Context usage: ${estimatedTokens}/${MAX_CONTEXT_TOKENS} tokens`,
  )

  if (estimatedTokens > MAX_CONTEXT_TOKENS) {
    throw new ContextLimitError(
      estimatedTokens,
      MAX_CONTEXT_TOKENS,
    )
  }

  return messages
}