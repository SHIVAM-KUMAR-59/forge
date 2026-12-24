import { resetConversation } from '../agents/conversation.js'
import {
  displayExitMessage,
  displayMutedMessage,
  displayNormalMessage,
  displayPrimaryMessage,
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
]

export const handleCommands = (command: string): string => {
  switch (command) {
    case '/version':
      return versionCommand()
    case '/help':
      return helpCommand()
    case '/exit':
      return exitCommand()
    case '/reset':
      return resetCommand()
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
