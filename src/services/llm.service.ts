import { GROQ_AI_MODEL_NAME } from '../config/env.js'
import { GROQ } from '../config/llm.js'
import { SYSTEM_PROMPT } from '../prompts/system.js'
import {
  APIError,
  APIConnectionError,
  APIConnectionTimeoutError,
  APIUserAbortError,
  AuthenticationError,
  PermissionDeniedError,
  BadRequestError,
  NotFoundError,
  RateLimitError,
  InternalServerError,
} from 'groq-sdk'
import { LLMError, type LLMErrorCode } from '../errors/llm.errors.js'
import { tools } from '../tools/registry.js'
import { executeToolCall } from '../tools/executor.js'
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.mjs'

const MAX_TOOL_CALL_ROUNDS = 10

const classifyGroqError = (error: unknown): LLMError => {
  let code: LLMErrorCode = 'UNKNOWN'
  let message = 'An unexpected LLM error occurred.'

  if (error instanceof APIConnectionTimeoutError) {
    code = 'TIMEOUT'
    message = 'The request to the LLM provider timed out.'
  } else if (error instanceof APIUserAbortError) {
    code = 'UNKNOWN'
    message = 'The LLM request was cancelled.'
  } else if (error instanceof AuthenticationError) {
    code = 'AUTHENTICATION'
    message = 'LLM provider authentication failed. Check your API key.'
  } else if (error instanceof PermissionDeniedError) {
    code = 'PERMISSION_DENIED'
    message = 'The LLM provider denied permission for this request.'
  } else if (error instanceof BadRequestError) {
    code = 'INVALID_REQUEST'
    message = 'The LLM provider rejected the request.'
  } else if (error instanceof NotFoundError) {
    code = 'NOT_FOUND'
    message = 'The requested LLM resource was not found.'
  } else if (error instanceof RateLimitError) {
    code = 'RATE_LIMIT'
    message = 'LLM rate limit exceeded. Please try again later.'
  } else if (error instanceof InternalServerError) {
    code = 'PROVIDER_ERROR'
    message = 'The LLM provider encountered a server error.'
  } else if (error instanceof APIConnectionError) {
    code = 'CONNECTION_ERROR'
    message = 'Could not connect to the LLM provider.'
  } else if (error instanceof APIError) {
    code = 'UNKNOWN'
    message = `LLM provider returned an unexpected error (HTTP ${error.status}).`
  }

  return new LLMError(code, message, error)
}

export const generateResponse = async (userPrompt: string): Promise<string> => {
  try {
    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ]

    let totalToolCallRounds = 0
    while (true) {
      const response = await GROQ.chat.completions.create({
        messages,
        model: GROQ_AI_MODEL_NAME,
        tools,
        tool_choice: 'auto',
      })

      const message = response.choices[0]?.message

      if (!message) {
        throw new LLMError(
          'EMPTY_RESPONSE',
          'The model returned an empty response.',
        )
      }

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

      if (totalToolCallRounds >= MAX_TOOL_CALL_ROUNDS) {
        throw new Error("Maximum tool-call rounds reached. Stopping further tool execution.")
      }

      // Preserve the assistant's tool-call request in conversation history.
      messages.push(message)

      // Execute each requested tool and append its result.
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

      // Continue so Groq can process the tool results.
      totalToolCallRounds++
    }
  } catch (error) {
    if (error instanceof LLMError) {
      throw error
    }

    throw classifyGroqError(error)
  }
}
