import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

const appName = 'FORGE'
const appDescription =
  'An AI-powered coding agent built from scratch, exploring agent harnesses, context engineering and tool orchestration.'
const cyan = '\x1b[36m'
const red = '\x1b[31m'
const reset = '\x1b[0m'

console.log(`${cyan}
==============================
   ${appName}
==============================
${reset}`)
console.log(`${appDescription}\n`)

console.log(
  `\n\x1b[90mCurrently working directory: ${cyan}${process.cwd()}${reset}`,
)

async function startPromptLoop() {
  console.log(`\n\x1b[90mType 'exit' to quit the application.${reset}`)
  const rl = readline.createInterface({ input, output })

  rl.on('SIGINT', () => {
    console.log(`\n${red}CTRL + C pressed. Exited the application.${reset}`)
    rl.close()
  })

  try {
    while (true) {
      const answer = await rl.question('> ')

      // Exit condition
      if (answer.trim().toLowerCase() === 'exit') {
        console.log(`${red}Exited the application.${reset}`)
        break
      }

      // ignore empty input
      if (answer.trim() === '') {
        continue
      }

      // Handle the input      
      console.log(`You entered: ${answer}`)
    }
  } finally {
    // Always close the interface so the process can exit cleanly
    rl.close()
  }
}

startPromptLoop()
