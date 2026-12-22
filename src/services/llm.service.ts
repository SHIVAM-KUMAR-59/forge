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
    const response = await GROQ.chat.completions.create({
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      model: GROQ_AI_MODEL_NAME,
      tools: tools,
      tool_choice: 'auto',
    })

    const content = response.choices[0]?.message?.content
    const toolCalls = response.choices[0]?.message?.tool_calls

    if (toolCalls?.length) {
      console.log(toolCalls)
      return 'Tool call received.'
    }

    if (!content) {
      throw new LLMError(
        'EMPTY_RESPONSE',
        'The model returned an empty response.',
      )
    }

    return content
  } catch (error) {
    if (error instanceof LLMError) {
      throw error
    }

    throw classifyGroqError(error)
  }
}
