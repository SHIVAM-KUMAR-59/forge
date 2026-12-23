import type { ChatCompletionMessageToolCall } from 'groq-sdk/resources/chat/completions.mjs'
import { toolImplementations } from './registry.js'
import { searchFilesTool } from './search-files.js'

type ToolArguments = {
  path?: string
  recursive?: boolean
  query?: string
  filePattern?: string
  caseSensitive?: boolean
}

export const executeToolCall = async (
  toolCall: ChatCompletionMessageToolCall,
): Promise<string> => {
  const toolName = toolCall.function?.name

  const tool = toolImplementations[toolName as keyof typeof toolImplementations]

  if (!tool) {
    throw new Error(`Unknown tool: ${toolName}`)
  }

  let toolArgs: ToolArguments

  try {
    toolArgs = JSON.parse(toolCall.function?.arguments) as ToolArguments
  } catch {
    throw new Error(`Invalid JSON arguments for tool: ${toolName}`)
  }

  if (toolName === 'read_file') {
    if (typeof toolArgs.path !== 'string' || !toolArgs.path.trim()) {
      throw new Error('read_file requires a valid path.')
    }

    return await toolImplementations.read_file(toolArgs.path)
  }

  if (toolName === 'list_files') {
    if (toolArgs.path !== undefined && typeof toolArgs.path !== 'string') {
      throw new Error('list_files path must be a string.')
    }

    if (
      toolArgs.recursive !== undefined &&
      typeof toolArgs.recursive !== 'boolean'
    ) {
      throw new Error('list_files recursive must be a boolean.')
    }

    return await toolImplementations.list_files(
      toolArgs.path ?? '',
      toolArgs.recursive ?? false,
    )
  }

  if (toolName === 'search_files') {
    if (typeof toolArgs.query !== 'string' || !toolArgs.query.trim()) {
      throw new Error('search_files requires a valid query.')
    }

    if (toolArgs.path !== undefined && typeof toolArgs.path !== 'string') {
      throw new Error('search_files path must be a string.')
    }

    if (
      toolArgs.filePattern !== undefined &&
      typeof toolArgs.filePattern !== 'string'
    ) {
      throw new Error('search_files filePattern must be a string.')
    }

    if (
      toolArgs.caseSensitive !== undefined &&
      typeof toolArgs.caseSensitive !== 'boolean'
    ) {
      throw new Error('search_files caseSensitive must be a boolean.')
    }

    return searchFilesTool(
      toolArgs.query,
      toolArgs.path ?? '',
      toolArgs.filePattern,
      toolArgs.caseSensitive ?? false,
    )
  }

  return await tool(toolArgs.path ?? '')
}
