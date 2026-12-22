import { handleCommands } from './cli/commands.js'
import { ReadInput } from './cli/input.js'
import { displayAppInfo, displayCtrlCMessage, displayErrorMessage, displayNormalMessage } from './cli/ui.js'
import { validateEnvironment } from './config/env.js'
import { LLMError } from './errors/llm.errors.js'
import { generateResponse } from './services/llm.service.js'

export const start = async () => {
  validateEnvironment()
  displayAppInfo()

  let running = true
  const readInput = new ReadInput()

  process.once('SIGINT', () => {
    displayCtrlCMessage()
    running = false
    // readInput.closeInput()
  })

  try {
    while (running) {
      const input = await readInput.readInput()

      if (input === null) {
        running = false
        break
      }

      if (input === '') {
        continue
      }

      if (input.startsWith('/')) {
        const result = handleCommands(input)

        if (result === 'exit') {
          running = false
          break
        }
      } else {

        try {
          const response = await generateResponse(input)
          displayNormalMessage(response)
          console.log()
        } catch (err) {
          if (err instanceof LLMError) {
            displayErrorMessage(err)
            console.log()
          } else {
            displayErrorMessage(err instanceof Error ? err : new Error(String(err)))
            console.log()
          }
        }
      }
    }
  } finally {
    readInput.closeInput()
  }
}
