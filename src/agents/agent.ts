import { SYSTEM_PROMPT } from '../prompts/system.js'
import { tools } from '../tools/registry.js'
import { executeToolCall } from '../tools/executor.js'
import { generateResponse } from '../services/llm.service.js'
import { LLMError } from '../errors/llm.errors.js'
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.mjs'

const MAX_TOOL_CALL_ROUNDS = 10

export const runAgent = async (userPrompt: string): Promise<string> => {
  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ]

  let totalToolCallRounds = 0

  while (true) {
    const message = await generateResponse(messages, tools)

    const toolCalls = message.tool_calls

    // No tool calls: the assistant has produced its final response.
    if (!toolCalls?.length) {
      if (!message.content) {
        throw new LLMError(
          'EMPTY_RESPONSE',
          'The model returned an empty response.',
        )
      }

      return message.content
    }

    // Prevent unlimited tool-call rounds.
    if (totalToolCallRounds >= MAX_TOOL_CALL_ROUNDS) {
      throw new Error(
        'Maximum tool-call rounds reached. Stopping further tool execution.',
      )
    }

    totalToolCallRounds++

    // Preserve the assistant's tool-call request.
    messages.push(message)

    // Execute requested tools and append their results.
    for (const toolCall of toolCalls) {
      let toolCallResult: string

      try {
        toolCallResult = await executeToolCall(toolCall)
      } catch (error) {
        toolCallResult =
          error instanceof Error
            ? `Tool execution failed: ${error.message}`
            : 'Tool execution failed due to an unknown error.'
      }

      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: toolCallResult,
      })
    }
  }
}
