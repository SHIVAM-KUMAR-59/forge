import { resetConversation } from '../agents/conversation.js'
import { discoverSkills } from '../agents/skills.js'
import { loadCheckpoint } from '../agents/checkpoints.js'
import {
  displayExitMessage,
  displayMutedMessage,
  displayNormalMessage,
  displayPrimaryMessage,
  displayWarningMessage,
} from './ui.js'

const commandList = [
  {
    name: '/version',
    description: 'Prints the current version of the application.',
  },
  {
    name: '/reset',
    description: 'Clears the current conversation history.',
  },
  {
    name: '/exit',
    description: 'Exits the running application.',
  },
  {
    name: '/help',
    description: 'Displays all the available commands.',
  },
  { name: '/skills', description: 'Lists available Forge skills.' },
  { name: '/checkpoint', description: 'Shows the saved execution checkpoint.' },
  { name: '/resume', description: 'Displays pending work from the saved checkpoint.' },
]

export const handleCommands = async (command: string): Promise<string> => {
  switch (command) {
    case '/version':
      return versionCommand()
    case '/help':
      return helpCommand()
    case '/exit':
      return exitCommand()
    case '/reset':
      return resetCommand()
    case '/skills':
      displayNormalMessage(`Available skills: ${(await discoverSkills()).join(', ')}`)
      return 'continue'
    case '/checkpoint':
    case '/resume': {
      let checkpoint
      try {
        checkpoint = await loadCheckpoint()
      } catch (error) {
        displayWarningMessage(`Checkpoint could not be loaded safely: ${error instanceof Error ? error.message : 'invalid checkpoint data'}`)
        return 'continue'
      }
      if (!checkpoint) displayNormalMessage('No saved execution checkpoint found.')
      else {
        displayNormalMessage(`Checkpoint updated ${checkpoint.updatedAt}:`)
        for (const task of checkpoint.plan.tasks) displayMutedMessage(`${task.status}: ${task.description}${task.error ? ` — ${task.error}` : ''}`)
        displayMutedMessage(`Previously completed operations: ${checkpoint.completedOperations.join(', ') || 'none'}`)
        displayMutedMessage(`Previously failed operations: ${checkpoint.failedOperations.join(', ') || 'none'}`)
        if (command === '/resume') displayWarningMessage('Forge will not replay logged operations automatically. Verify any running task before asking Forge to continue from the pending work.')
      }
      return 'continue'
    }
    default:
      return unknownCommand()
  }
}

const versionCommand = (): string => {
  displayNormalMessage('Current working version: v1.0.0')
  console.log()
  return 'continue'
}

const helpCommand = (): string => {
  displayNormalMessage('\nHere are all the commands available:')
  for (let commands of commandList) {
    displayPrimaryMessage(`\n${commands.name}`)
    displayMutedMessage(commands.description)
  }
  console.log()
  return 'continue'
}

const exitCommand = (): string => {
  displayExitMessage()
  console.log()
  return 'exit'
}

const unknownCommand = (): string => {
  displayNormalMessage(
    'No such command found, use /help to look for available commands.',
  )
  console.log()
  return 'continue'
}

const resetCommand = (): string => {
  resetConversation()
  displayNormalMessage(
    'Conversation history cleared. Starting a new conversation.',
  )
  console.log()
  return 'continue'
}
