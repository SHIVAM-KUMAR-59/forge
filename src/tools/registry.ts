import { readFileDefinition, readFileTool } from "./read-file.js";

export const toolImplementations = {
    read_file: readFileTool
}

export const tools = [
    readFileDefinition
]