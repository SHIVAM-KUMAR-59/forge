import type { ChatCompletionMessageParam, ChatCompletionTool } from 'groq-sdk/resources/chat/completions.mjs'

export const estimateTokens = (text: string): number => {
  return Math.ceil(text.length / 4)
}

export const estimateMessageTokens = (
  messages: ChatCompletionMessageParam[],
): number => {
  return messages.reduce((total, message) => {
    let messageTokens = 4

    if (typeof message.content === 'string') {
      messageTokens += estimateTokens(message.content)
    }

    if ('tool_calls' in message && message.tool_calls) {
      messageTokens += estimateTokens(JSON.stringify(message.tool_calls))
    }

    return total + messageTokens
  }, 0)
}

export const estimateToolTokens = (tools: ChatCompletionTool[]): number => {
  return estimateTokens(JSON.stringify(tools))
}