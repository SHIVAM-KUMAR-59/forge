import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { displayCtrlCMessage, displayExitMessage } from './ui.js'

export const readInput = async (): Promise<string | undefined> => {
  const rl = readline.createInterface({ input, output })

  rl.on('SIGINT', () => {
    displayCtrlCMessage()
    rl.close()
  })

  try {
    const answer = await rl.question('> ')

    // Exit condition
    if (answer.trim().toLowerCase() === 'exit') {
      displayExitMessage()
      return
    }

    // ignore empty input
    if (answer.trim() === '') {
      return
    }

    return answer.trim()
  } finally {
    // Always close the interface so the process can exit cleanly
    rl.close()
  }
}
