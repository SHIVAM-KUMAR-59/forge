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
import { setCommandPermissionCheck } from './tools/run-command.js'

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
  setCommandPermissionCheck(async (command, args) => {
    displayWarningMessage(`Forge requests approval to run: ${command} ${args.join(' ')}`)
    return readInput.confirm('Allow this command?')
  })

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
        const result = await handleCommands(input)

        if (result === 'exit') {
          running = false
          break
        }
      } else {
        try {
          const result = await runAgent(input)
          displayNormalMessage(result.response)
          displayMutedMessage(
            `Execution: ${(result.state.duration / 1000).toFixed(2)}s, ${result.state.totalLLMRequests} LLM requests, ${result.state.totalToolCallRounds} rounds, ${result.state.totalToolCalls} tool calls, ~${result.state.estimatedTokens} estimated input tokens, ${result.state.providerTokens === null ? 'provider usage unavailable' : `${result.state.providerTokens} provider tokens`}, ${result.state.errors.length} errors.`,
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
    setCommandPermissionCheck(null)
    readInput.closeInput()
  }
}
