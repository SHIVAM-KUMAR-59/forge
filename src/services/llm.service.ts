import { GROQ_AI_MODEL_NAME } from '../config/env.js'
import { GROQ } from '../config/llm.js'
import { SYSTEM_PROMPT } from '../prompts/system.js'

export const generateResponse = async (userPrompt: string): Promise<string> => {
  const response = await GROQ.chat.completions.create({
    messages: [
      {
        role: 'system',
        content: SYSTEM_PROMPT,
      },
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    model: GROQ_AI_MODEL_NAME,
  })
  const content = response.choices[0]?.message?.content

  if (!content) {
    throw new Error('The model returned an empty response.')
  }

  return content
}
