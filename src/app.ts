import { handleCommands } from './cli/commands.js'
import { ReadInput } from './cli/input.js'
import {
  displayAppInfo,
  displayCtrlCMessage,
  displayErrorMessage,
  displayMutedMessage,
  displayNormalMessage,
  displayWarningMessage,
} from './cli/ui.js'
import { validateEnvironment } from './config/env.js'
import { LLMError } from './errors/llm.errors.js'
import { runAgent } from './agents/agent.js'
import { getRepositoryRoot } from './repository/repository.js'
import { setRepositoryRoot } from './repository/context.js'

export const start = async () => {
  validateEnvironment()
  displayAppInfo()

  const repoRoot = await getRepositoryRoot()
  setRepositoryRoot(repoRoot)

  if (repoRoot) {
    displayMutedMessage(`Current working root: ${repoRoot}`)
  } else {
    displayWarningMessage('Repository root not found.')
  }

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
          const result = await runAgent(input)
          displayNormalMessage(result.response)
          displayMutedMessage(
            `Execution: ${(result.state.duration / 1000).toFixed(2)}s ${result.state.totalToolCallRounds} rounds, ${result.state.totalToolCalls} tool calls, ${result.state.errors.length} errors.`,
          )
          console.log()
        } catch (err) {
          if (err instanceof LLMError) {
            displayErrorMessage(err)
            console.log()
          } else {
            displayErrorMessage(
              err instanceof Error ? err : new Error(String(err)),
            )
            console.log()
          }
        }
      }
    }
  } finally {
    readInput.closeInput()
  }
}
