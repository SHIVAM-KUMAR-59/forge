import { describe, expect, it } from 'vitest'
import type { ChatCompletionMessageToolCall } from 'groq-sdk/resources/chat/completions.mjs'
import { executeToolCall } from '../../tools/executor.js'

const call = (name: string, args: string): ChatCompletionMessageToolCall => ({
  id: 'tool-call', type: 'function', function: { name, arguments: args },
})

describe('tool argument validation', () => {
  it('rejects malformed, non-object, and unexpected arguments before dispatch', async () => {
    await expect(executeToolCall(call('read_file', '{'))).rejects.toThrow('Invalid JSON arguments')
    await expect(executeToolCall(call('read_file', '[]'))).rejects.toThrow('Invalid JSON arguments')
    await expect(executeToolCall(call('read_file', '{"path":"README.md","extra":true}'))).rejects.toThrow('Unexpected argument')
  })

  it('validates required values before filesystem dispatch', async () => {
    await expect(executeToolCall(call('read_file', '{"path":" "}'))).rejects.toThrow('requires a valid path')
    await expect(executeToolCall(call('run_command', '{"command":"node","args":"--version"}'))).rejects.toThrow('array of string arguments')
  })
})
