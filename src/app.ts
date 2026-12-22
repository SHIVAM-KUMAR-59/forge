import { handleCommands } from './cli/commands.js'
import { ReadInput } from './cli/input.js'
import { displayAppInfo, displayCtrlCMessage } from './cli/ui.js'
import { validateEnvironment } from './config/env.js'

export const start = async () => {
  validateEnvironment()
  displayAppInfo()

  let running = true
  const readInput = new ReadInput()

  if (readInput === null) {
    running = false
  }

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
        console.log('Input is normal text:', input)
        console.log()
      }
    }
  } finally {
    readInput.closeInput()
  }
}
