import { readFile } from 'node:fs/promises';
import { resolveRepositoryPath } from './path-guard.js'
import { getCurrentRepositoryRoot } from '../repository/context.js'

export const readFileDefinition = {
  type: 'function',
  function: {
    name: 'read_file',
    description: "Read a file from the user's system",
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'The path of the file you need to read.',
        },
      },
      required: ['path'],
    },
  },
}

export const readFileTool = async (path: string): Promise<string> => {
  const root = getCurrentRepositoryRoot()
  const safePath = await resolveRepositoryPath(path, false, root ?? undefined)
  return readFile(safePath, 'utf-8')
}
