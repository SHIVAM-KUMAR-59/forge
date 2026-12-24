import { tools } from '../tools/registry.js'
import { executeToolCall } from '../tools/executor.js'
import { generateResponse } from '../services/llm.service.js'
import { LLMError } from '../errors/llm.errors.js'

import type {
  AgentExecutionResult,
  AgentExecutionState,
} from './agent.type.js'

import { addMessage } from './conversation.js'
import { buildContext } from './context.js'

const MAX_TOOL_CALL_ROUNDS = 10

export const runAgent = async (
  userPrompt: string,
): Promise<AgentExecutionResult> => {
  const startedAt = Date.now()

  const agentExecutionState: AgentExecutionState = {
    status: 'running',
    totalToolCallRounds: 0,
    totalToolCalls: 0,
    errors: [],
    duration: 0,
  }

  try {
    const messages = await buildContext(userPrompt)

    while (true) {
      const message = await generateResponse(messages, tools)

      console.log(
        'Tool calls:',
        message.tool_calls?.map((call) => ({
          name: call.function.name,
          arguments: call.function.arguments,
        })),
      )

      const toolCalls = message.tool_calls

      // No tool calls: the assistant has produced its final response.
      if (!toolCalls?.length) {
        addMessage(message)

        if (!message.content) {
          throw new LLMError(
            'EMPTY_RESPONSE',
            'The model returned an empty response.',
          )
        }

        agentExecutionState.status = 'completed'
        agentExecutionState.duration = Date.now() - startedAt

        return {
          response: message.content,
          state: agentExecutionState,
        }
      }

      // Prevent unlimited tool-call rounds.
      if (
        agentExecutionState.totalToolCallRounds >=
        MAX_TOOL_CALL_ROUNDS
      ) {
        throw new Error(
          'Maximum tool-call rounds reached. Stopping further tool execution.',
        )
      }

      agentExecutionState.totalToolCallRounds++

      // Preserve assistant tool-call request in both histories.
      addMessage(message)
      messages.push(message)

      // Execute requested tools and append their results.
      for (const toolCall of toolCalls) {
        agentExecutionState.totalToolCalls++

        let toolCallResult: string

        try {
          toolCallResult = await executeToolCall(toolCall)
        } catch (error) {
          toolCallResult =
            error instanceof Error
              ? `Tool execution failed: ${error.message}`
              : 'Tool execution failed due to an unknown error.'

          agentExecutionState.errors.push(toolCallResult)
          console.log('Tool error:', toolCallResult)
        }

        const toolMessage = {
          role: 'tool' as const,
          tool_call_id: toolCall.id,
          content: toolCallResult,
        }

        addMessage(toolMessage)
        messages.push(toolMessage)
      }
    }
  } catch (error) {
    agentExecutionState.status = 'failed'
    agentExecutionState.duration = Date.now() - startedAt

    throw error
  }
}