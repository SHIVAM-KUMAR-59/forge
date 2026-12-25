import { writeFile, realpath } from 'node:fs/promises'
import { resolve, relative, dirname, basename, isAbsolute, sep } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'
import { resolveRepositoryPath } from './path-guard.js'

export const createFileDefinition = {
  type: 'function',
  function: {
    name: 'create_file',
    description:
      'Create a new file inside the repository with the provided content. Never overwrite an existing file.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'File path relative to the repository root.',
        },
        content: {
          type: 'string',
          description: 'Content to write into the new file.',
        },
      },
      required: ['path', 'content'],
    },
  },
}

export const createFileTool = async (
  path: string,
  content: string,
): Promise<string> => {
  const repositoryRoot = getCurrentRepositoryRoot()

  if (!repositoryRoot) {
    throw new Error('Repository root is not configured.')
  }

  if (!path.trim()) {
    throw new Error('File path cannot be empty.')
  }

  const root = await realpath(repositoryRoot)
  const targetPath = await resolveRepositoryPath(path, true)
  const parentPath = await realpath(dirname(targetPath))

  const relativePath = relative(root, targetPath)
  const relativeParentPath = relative(root, parentPath)

  if (
    isAbsolute(relativePath) ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativeParentPath) ||
    relativeParentPath === '..' ||
    relativeParentPath.startsWith(`..${sep}`)
  ) {
    throw new Error('Access denied: path is outside the repository.')
  }

  const filePath = resolve(parentPath, basename(targetPath))

  await writeFile(filePath, content, {
    encoding: 'utf-8',
    flag: 'wx',
  })

  return `Successfully created file: ${relative(root, filePath)}`
}
