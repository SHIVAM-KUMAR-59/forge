import { listFilesDefinition, listFilesTool } from "./list-files.js";
import { readFileDefinition, readFileTool } from "./read-file.js";

export const toolImplementations = {
    read_file: readFileTool,
    list_files: listFilesTool
}

export const tools = [
    readFileDefinition,
    listFilesDefinition
]