import type { ChatCompletionMessageToolCall } from 'groq-sdk/resources/chat/completions.mjs'
import { toolImplementations } from './registry.js'
import { searchFilesTool } from './search-files.js'
import { createFileTool } from './create-file.js'
import { editFileTool } from './edit-file.js'
import { runCommandTool } from './run-command.js'

type ToolArguments = {
  path?: string
  recursive?: boolean
  query?: string
  filePattern?: string
  caseSensitive?: boolean
  content?: string
  oldText?: string
  newText?: string
  replaceAll?: boolean
  command?: string
  args?: string[]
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
    const parsed: unknown = JSON.parse(toolCall.function?.arguments)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('arguments must be a JSON object')
    toolArgs = parsed as ToolArguments
  } catch {
    throw new Error(`Invalid JSON arguments for tool: ${toolName}`)
  }

  const allowedKeys: Record<string, string[]> = {
    read_file: ['path'], list_files: ['path', 'recursive'],
    search_files: ['query', 'path', 'filePattern', 'caseSensitive'],
    create_file: ['path', 'content'], edit_file: ['path', 'oldText', 'newText', 'replaceAll'],
    run_command: ['command', 'args'],
  }
  const invalidKey = Object.keys(toolArgs).find(key => !allowedKeys[toolName]?.includes(key))
  if (invalidKey) throw new Error(`Unexpected argument "${invalidKey}" for tool: ${toolName}`)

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

  if (toolName === 'create_file') {
    if (typeof toolArgs.path !== 'string' || !toolArgs.path.trim()) {
      throw new Error('create_file requires a valid path.')
    }

    if (typeof toolArgs.content !== 'string') {
      throw new Error('create_file requires content.')
    }

    return createFileTool(toolArgs.path, toolArgs.content)
  }
  if (toolName === 'edit_file') {
    if (typeof toolArgs.path !== 'string' || !toolArgs.path.trim()) {
      throw new Error('edit_file requires a valid path.')
    }

    if (typeof toolArgs.oldText !== 'string' || !toolArgs.oldText) {
      throw new Error('edit_file requires valid oldText.')
    }

    if (typeof toolArgs.newText !== 'string') {
      throw new Error('edit_file requires newText.')
    }

    if (
      toolArgs.replaceAll !== undefined &&
      typeof toolArgs.replaceAll !== 'boolean'
    ) {
      throw new Error('edit_file replaceAll must be a boolean.')
    }

    return editFileTool(
      toolArgs.path,
      toolArgs.oldText,
      toolArgs.newText,
      toolArgs.replaceAll ?? false,
    )
  }

  if (toolName === 'run_command') {
    if (typeof toolArgs.command !== 'string' || !toolArgs.command.trim()) {
      throw new Error('run_command requires a valid command.')
    }

    if (
      !Array.isArray(toolArgs.args) ||
      !toolArgs.args.every((arg) => typeof arg === 'string')
    ) {
      throw new Error('run_command requires an array of string arguments.')
    }

    return runCommandTool(toolArgs.command, toolArgs.args)
  }
  return await (tool as (path: string) => Promise<string>)(toolArgs.path ?? '')
}
