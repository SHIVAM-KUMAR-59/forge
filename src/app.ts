import { handleCommands } from "./cli/commands.js"
import { readInput } from "./cli/input.js"
import { displayAppInfo } from "./cli/ui.js"

export const start = async () => {
    displayAppInfo()

    while (true) {
        const input = await readInput()
        if (!input) {
            break;
        }

        if (input.startsWith('/')) {
            handleCommands(input)
        } else {
            console.log("input is a text")
        }
    }
}