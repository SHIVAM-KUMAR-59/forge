import { readFile } from 'node:fs/promises';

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

export const readFileTool = (path: string): Promise<string> => {
  return readFile(path, 'utf-8')
}
