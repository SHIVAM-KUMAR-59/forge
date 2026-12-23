import { listFilesDefinition, listFilesTool } from './list-files.js'
import { readFileDefinition, readFileTool } from './read-file.js'
import { searchFilesDefinition, searchFilesTool } from './search-files.js'
import { createFileDefinition, createFileTool } from './create-file.js'
import { editFileDefinition, editFileTool } from './edit-file.js'
import { runCommandDefinition, runCommandTool } from './run-command.js'

export const toolImplementations = {
  read_file: readFileTool,
  list_files: listFilesTool,
  search_files: searchFilesTool,
  create_file: createFileTool,
  edit_file: editFileTool,
  run_command: runCommandTool,
}

export const tools = [
  readFileDefinition,
  listFilesDefinition,
  searchFilesDefinition,
  createFileDefinition,
  editFileDefinition,
  runCommandDefinition,
]
