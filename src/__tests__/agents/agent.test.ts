import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatCompletionMessage, ChatCompletionMessageToolCall } from 'groq-sdk/resources/chat/completions.mjs'

const doubles = vi.hoisted(() => ({
  generateResponse: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  executeToolCall: vi.fn<(...args: unknown[]) => Promise<string>>(),
  saveCheckpoint: vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined),
}))

vi.mock('../../services/llm.service.js', () => ({ generateResponse: doubles.generateResponse, getProviderTokenUsage: () => null }))
vi.mock('../../tools/executor.js', () => ({ executeToolCall: doubles.executeToolCall }))
vi.mock('../../tools/registry.js', () => ({ tools: [] }))
vi.mock('../../agents/context.js', () => ({ buildContext: async (prompt: string) => [{ role: 'system', content: 'System stays' }, { role: 'user', content: prompt }] }))
vi.mock('../../agents/checkpoints.js', () => ({ saveCheckpoint: doubles.saveCheckpoint }))

import { runAgent } from '../../agents/agent.js'
import { resetConversation, getMessages } from '../../agents/conversation.js'

const toolCall = (id: string, name = 'read_file'): ChatCompletionMessageToolCall => ({
  id, type: 'function', function: { name, arguments: '{"path":"src/a.ts"}' },
})
const assistant = (content: string | null, calls?: ChatCompletionMessageToolCall[]): ChatCompletionMessage => ({
  role: 'assistant', content, ...(calls ? { tool_calls: calls } : {}),
}) as ChatCompletionMessage

describe('agent execution loop', () => {
  beforeEach(() => {
    resetConversation()
    doubles.generateResponse.mockReset()
    doubles.executeToolCall.mockReset()
    doubles.saveCheckpoint.mockClear()
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => vi.restoreAllMocks())

  it('executes multiple tool calls and then completes', async () => {
    doubles.generateResponse.mockResolvedValueOnce(assistant(null, [toolCall('one'), toolCall('two', 'search_files')])).mockResolvedValueOnce(assistant('Done'))
    doubles.executeToolCall.mockResolvedValueOnce('file contents').mockResolvedValueOnce('matches')
    const result = await runAgent('Read and search a file')
    expect(result.response).toBe('Done')
    expect(result.state.totalToolCalls).toBe(2)
    expect(result.state.totalLLMRequests).toBe(2)
    expect(doubles.executeToolCall).toHaveBeenCalledTimes(2)
    expect(getMessages().filter(message => message.role === 'tool')).toHaveLength(2)
  })

  it('returns tool failures to the model and can still complete', async () => {
    doubles.generateResponse.mockResolvedValueOnce(assistant(null, [toolCall('bad')])).mockResolvedValueOnce(assistant('Recovered'))
    doubles.executeToolCall.mockRejectedValueOnce(new Error('missing file'))
    const result = await runAgent('Read a file')
    expect(result.response).toBe('Recovered')
    expect(result.state.errors).toHaveLength(1)
    expect(getMessages().some(message => message.role === 'tool' && message.content === 'Tool execution failed: missing file')).toBe(true)
  })

  it('rejects empty assistant responses', async () => {
    doubles.generateResponse.mockResolvedValueOnce(assistant(''))
    await expect(runAgent('Hello')).rejects.toThrow('empty response')
  })

  it('stops after the tool round limit', async () => {
    doubles.generateResponse.mockImplementation(async () => {
      const index = doubles.generateResponse.mock.calls.length
      return assistant(null, [{ ...toolCall(`call-${index}`), function: { name: 'read_file', arguments: JSON.stringify({ path: `src/${index}.ts` }) } }])
    })
    doubles.executeToolCall.mockResolvedValue('ok')
    await expect(runAgent('Inspect this file')).rejects.toThrow('Maximum tool-call rounds')
    expect(doubles.executeToolCall).toHaveBeenCalledTimes(10)
    expect(doubles.generateResponse).toHaveBeenCalledTimes(11)
  })

  it('records failed work and a successful recovery in the plan checkpoint', async () => {
    doubles.generateResponse.mockResolvedValueOnce(assistant(null, [toolCall('failed')]))
      .mockResolvedValueOnce(assistant(null, [toolCall('recovery', 'search_files')]))
      .mockResolvedValueOnce(assistant('Recovered and completed the requested work'))
    doubles.executeToolCall.mockRejectedValueOnce(new Error('missing file')).mockResolvedValueOnce('found the right location')
    await runAgent('Implement the feature across several modules and add comprehensive tests')
    const [savedPlan, completed, failed] = doubles.saveCheckpoint.mock.lastCall!
    expect((savedPlan as { tasks: Array<{ id: string; status: string }> }).tasks.filter(task => task.status === 'failed')).toHaveLength(0)
    expect(completed).toContain('search_files:recovery')
    expect(failed).toContain('read_file:failed')
  })

  it('saves completed operations and pending recovery after an interrupted execution', async () => {
    doubles.generateResponse.mockResolvedValueOnce(assistant(null, [toolCall('done')])).mockRejectedValueOnce(new Error('provider disconnected'))
    doubles.executeToolCall.mockResolvedValueOnce('read complete')
    await expect(runAgent('Implement the feature across several modules and add comprehensive tests')).rejects.toThrow('provider disconnected')
    const [savedPlan, completed] = doubles.saveCheckpoint.mock.lastCall!
    const tasks = (savedPlan as { tasks: Array<{ id: string; status: string }> }).tasks
    expect(completed).toContain('read_file:done')
    expect(tasks.some(task => task.status === 'failed')).toBe(true)
    expect(tasks.some(task => task.id.endsWith('-recovery') && task.status === 'pending')).toBe(true)
  })
})
