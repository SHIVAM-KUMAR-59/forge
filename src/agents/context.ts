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

import { CONTEXT_TOKEN_BUDGET, MAX_CONTEXT_TOKENS } from './context.type.js'
import { ContextLimitError } from '../errors/context.errors.js'
import { addMessage, replaceMessages } from './conversation.js'
import { resolveDependencies } from './dependency-resolver.js'
import { activateSkills, loadSkillInstructions } from './skills.js'

export const buildContext = async (
  userPrompt: string,
): Promise<ChatCompletionMessageParam[]> => {
  const history = getMessages()
  const userMessage: ChatCompletionMessageParam = {
    role: 'user',
    content: userPrompt,
  }
  addMessage(userMessage)
  const messages = [...getMessages()]

  const repositoryRoot = getCurrentRepositoryRoot()

  if (repositoryRoot) {
    messages.unshift({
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
      const pathsToRead = new Set(relevantPaths)
      for (const path of relevantPaths) {
        const content = await readFileTool(path).catch(() => '')
        for (const dependency of resolveDependencies(path, content, candidatePaths)) pathsToRead.add(dependency)
      }
      const candidates = await Promise.all(
        [...pathsToRead].map(async (path) => {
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

        messages.unshift({ role: 'system', content: `Relevant repository files:\n\n${fileContext}` })
      }
    } catch (error) {
      messages.unshift({ role: 'system', content: `Repository context could not be fully loaded: ${error instanceof Error ? error.message : String(error)}` })
    }
  }

  const skillText = await loadSkillInstructions(await activateSkills(userPrompt))
  if (skillText) messages.unshift({ role: 'system', content: `Activated skills:\n${skillText}` })

  // Bound stale history while retaining the current prompt and recent complete turns.
  const budget = CONTEXT_TOKEN_BUDGET.conversation
  let historyTokens = estimateMessageTokens(messages)
  if (historyTokens > budget) {
    const systemMessages = messages.filter(m => m.role === 'system')
    const conversational = messages.filter(m => m.role !== 'system')
    const retained: ChatCompletionMessageParam[] = []
    let used = 0
    for (const item of conversational.slice().reverse()) {
      const size = estimateMessageTokens([item])
      if (retained.length && used + size > budget * 0.65) break
      retained.unshift(item); used += size
    }
    const dropped = conversational.slice(0, conversational.length - retained.length)
    const summary = dropped.filter(m => m.role === 'user' || m.role === 'assistant').map(m => `${m.role}: ${typeof m.content === 'string' ? m.content.slice(0, 500) : '[tool interaction]'}`).join('\n')
    const earlierSummaries = history.filter(m => m.role === 'system' && typeof m.content === 'string' && m.content.startsWith('Earlier conversation summary'))
    const compacted: ChatCompletionMessageParam[] = [...systemMessages]
    const summaryMessage: ChatCompletionMessageParam | null = summary ? { role: 'system', content: `Earlier conversation summary (compressed once; preserve as context):\n${summary.slice(-5000)}` } : null
    if (summaryMessage) compacted.push(summaryMessage)
    compacted.push(...retained)
    replaceMessages([history[0]!, ...earlierSummaries, ...(summaryMessage ? [summaryMessage] : []), ...retained])
    messages.splice(0, messages.length, ...compacted)
    historyTokens = estimateMessageTokens(messages)
  }

  const estimatedTokens =
    estimateMessageTokens(messages) + estimateToolTokens(tools)

  if (estimatedTokens > MAX_CONTEXT_TOKENS) {
    throw new ContextLimitError(
      estimatedTokens,
      MAX_CONTEXT_TOKENS,
    )
  }

  return messages
}
