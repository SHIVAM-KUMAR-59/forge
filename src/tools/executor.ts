import type { ChatCompletionMessageToolCall } from 'groq-sdk/resources/chat/completions.mjs'
import { toolImplementations } from './registry.js'

type ToolArguments = {
  path: string
}

export const executeToolCall = async (
  toolCall: ChatCompletionMessageToolCall,
): Promise<string> => {
  const toolName = toolCall.function?.name

  const tool = toolImplementations[
    toolName as keyof typeof toolImplementations
  ]

  if (!tool) {
    throw new Error(`Unknown tool: ${toolName}`)
  }

  let toolArgs: ToolArguments

  try {
    toolArgs = JSON.parse(toolCall.function?.arguments) as ToolArguments
  } catch {
    throw new Error(`Invalid JSON arguments for tool: ${toolName}`)
  }

  if (typeof toolArgs.path !== 'string' || !toolArgs.path.trim()) {
    throw new Error(`Invalid or missing path argument for tool: ${toolName}`)
  }

  return await tool(toolArgs.path)
}