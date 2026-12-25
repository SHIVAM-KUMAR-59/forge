import { beforeEach, describe, expect, it } from 'vitest'
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.mjs'
import { buildContext } from '../../agents/context.js'
import { getMessages, replaceMessages } from '../../agents/conversation.js'
import { SYSTEM_PROMPT } from '../../prompts/system.js'
import { setRepositoryRoot } from '../../repository/context.js'

describe('context history and budget', () => {
  beforeEach(() => {
    setRepositoryRoot(null)
    replaceMessages([{ role: 'system', content: SYSTEM_PROMPT }])
  })

  it('compacts long history while preserving system instructions and recent tool results', async () => {
    const history: ChatCompletionMessageParam[] = [{ role: 'system', content: SYSTEM_PROMPT }]
    for (let index = 0; index < 100; index++) history.push({ role: 'user', content: `Old prompt ${index} ${'history '.repeat(120)}` })
    history.push({ role: 'tool', tool_call_id: 'recent-tool', content: 'Most recent tool result: verified output' })
    replaceMessages(history)
    const context = await buildContext('Continue from the latest tool result')
    expect(context.some(message => message.role === 'system' && typeof message.content === 'string' && message.content.includes(SYSTEM_PROMPT.slice(0, 50)))).toBe(true)
    expect(context.some(message => message.role === 'tool' && message.content === 'Most recent tool result: verified output')).toBe(true)
    expect(getMessages().some(message => message.role === 'system' && typeof message.content === 'string' && message.content.startsWith('Earlier conversation summary'))).toBe(true)
    const summaryCount = getMessages().filter(message => message.role === 'system' && typeof message.content === 'string' && message.content.startsWith('Earlier conversation summary')).length
    await buildContext('A short follow up')
    expect(getMessages().filter(message => message.role === 'system' && typeof message.content === 'string' && message.content.startsWith('Earlier conversation summary'))).toHaveLength(summaryCount)
    const firstSummary = getMessages().find(message => message.role === 'system' && typeof message.content === 'string' && message.content.startsWith('Earlier conversation summary'))
    replaceMessages([...getMessages(), ...Array.from({ length: 100 }, (_, index) => ({ role: 'user' as const, content: `Another old prompt ${index} ${'context '.repeat(120)}` }))])
    await buildContext('One more continuation')
    expect(getMessages()).toContainEqual(firstSummary)
  })

  it('rejects a prompt that exceeds the hard context ceiling', async () => {
    await expect(buildContext('x'.repeat(140_000))).rejects.toThrow('Context limit exceeded')
  })
})
