import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatCompletionMessageParam, ChatCompletionTool } from 'groq-sdk/resources/chat/completions.mjs'

const createCompletion = vi.hoisted(() => vi.fn())
vi.mock('../../config/env.js', () => ({ GROQ_AI_MODEL_NAME: 'test-model' }))
vi.mock('../../config/llm.js', () => ({ GROQ: { chat: { completions: { create: createCompletion } } } }))

import { generateResponse, getProviderTokenUsage } from '../../services/llm.service.js'

describe('Groq usage capture', () => {
  afterEach(() => createCompletion.mockReset())

  it('exposes exact provider usage when returned without requiring credentials', async () => {
    createCompletion.mockResolvedValueOnce({ choices: [{ message: { role: 'assistant', content: 'hello' } }], usage: { total_tokens: 42 } })
    const message = await generateResponse([{ role: 'user', content: 'hello' }] as ChatCompletionMessageParam[], [] as ChatCompletionTool[])
    expect(getProviderTokenUsage(message)).toBe(42)
  })

  it('returns unavailable when the provider omits usage metadata', async () => {
    createCompletion.mockResolvedValueOnce({ choices: [{ message: { role: 'assistant', content: 'hello' } }] })
    const message = await generateResponse([{ role: 'user', content: 'hello' }] as ChatCompletionMessageParam[], [] as ChatCompletionTool[])
    expect(getProviderTokenUsage(message)).toBeNull()
  })
})
