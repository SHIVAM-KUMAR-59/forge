import { SYSTEM_PROMPT } from '../prompts/system.js'
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.mjs'

let messages: ChatCompletionMessageParam[] = [
  {
    role: 'system',
    content: SYSTEM_PROMPT,
  },
]

export const getMessages = (): ChatCompletionMessageParam[] => {
  return [...messages]
}

export const addMessage = (message: ChatCompletionMessageParam): void => {
  messages.push(message)
}

export const replaceMessages = (next: ChatCompletionMessageParam[]): void => {
  messages = [...next]
}

export const resetConversation = (): void => {
  messages = [
    {
      role: 'system',
      content: SYSTEM_PROMPT,
    },
  ]
}
