const appName = 'FORGE'
const appDescription =
  'An AI-powered coding agent built from scratch, exploring agent harnesses, context engineering and tool orchestration.'
const cyan = '\x1b[36m'
const red = '\x1b[31m'
const grey = '\x1b[90m'
const yellow = '\x1b[33m'
const reset = '\x1b[0m'

export const displayAppInfo = () => {
  console.log(`${cyan}
==============================
   ${appName}
   \nv1.0.0
==============================
${reset}`)
  console.log(`${appDescription}\n`)
  console.log(
    `\n${grey}Currently working directory: ${cyan}${process.cwd()}${reset}`,
  )
}

export const displayExitMessage = () => {
  console.log(`${red}Exited the application.${reset}`)
}

export const displayCtrlCMessage = () => {
  console.log(`\n${red}CTRL + C pressed. Exited the application.${reset}`)
}

export const displayPromptMessage = () => {
  console.log(`\n${grey}Type 'exit' to quit the application.${reset}`)
}

export const displayErrorMessage = (error: Error) => {
  console.error(`${red}Error: ${error.message}${reset}`)
}

export const displayWarningMessage = (message: string) => {
  console.warn(`${yellow}Warning: ${message}${reset}`)
}

export const displayNormalMessage = (message: string) => {
    console.log(message)
}

export const displayMutedMessage = (message: string) => {
  console.warn(`${grey}${message}${reset}`)
}

export const displayPrimaryMessage = (message: string) => {
  console.warn(`${cyan}${message}${reset}`)
}