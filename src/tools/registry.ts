import { listFilesDefinition, listFilesTool } from './list-files.js'
import { readFileDefinition, readFileTool } from './read-file.js'
import { searchFilesDefinition, searchFilesTool } from './search-files.js'

export const toolImplementations = {
  read_file: readFileTool,
  list_files: listFilesTool,
  search_files: searchFilesTool,
}

export const tools = [
  readFileDefinition,
  listFilesDefinition,
  searchFilesDefinition,
]