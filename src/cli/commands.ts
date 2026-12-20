import { displayMutedMessage, displayNormalMessage, displayPrimaryMessage } from "./ui.js";

const commandList = [
    {
        "name": "/version",
        "description": "Prints the current version of the application."
    },
    {
        "name": "/exit",
        "description": "Exits the running application."
    },
    {
        "name": "/help",
        "description": "Displays all the available commands."
    }
]

export const handleCommands = (command: string) => {
    switch (command) {
        case '/version':
            versionCommand();
            break;
        case '/help':
            helpCommand();
            break;
        default:
            break;
    }
}

const versionCommand = () => {
    displayNormalMessage('Current working version: v1.0.0')
}

const helpCommand = () => {
    displayNormalMessage("\nHere are all the commands available:")
    for (let commands of commandList) {
        displayPrimaryMessage(`\n${commands.name}`)
        displayMutedMessage(commands.description)
    }
}