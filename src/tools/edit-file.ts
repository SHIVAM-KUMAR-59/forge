import { readFile, writeFile, realpath, stat } from 'node:fs/promises'
import { relative, isAbsolute, sep } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'
import { resolveRepositoryPath } from './path-guard.js'

export const editFileDefinition = {
  type: 'function',
  function: {
    name: 'edit_file',
    description:
      'Edit an existing repository file by replacing specific text. The original text must exist. By default, it must match exactly once.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'File path relative to the repository root.',
        },
        oldText: {
          type: 'string',
          description: 'Exact existing text that should be replaced.',
        },
        newText: {
          type: 'string',
          description: 'Replacement text.',
        },
        replaceAll: {
          type: 'boolean',
          description:
            'Replace every occurrence instead of requiring exactly one match. Defaults to false.',
        },
      },
      required: ['path', 'oldText', 'newText'],
    },
  },
}

export const editFileTool = async (
  path: string,
  oldText: string,
  newText: string,
  replaceAll = false,
): Promise<string> => {
  const repositoryRoot = getCurrentRepositoryRoot()

  if (!repositoryRoot) {
    throw new Error('Repository root is not configured.')
  }

  if (!path.trim()) {
    throw new Error('File path cannot be empty.')
  }

  if (!oldText) {
    throw new Error('oldText cannot be empty.')
  }

  const root = await realpath(repositoryRoot)
  const targetPath = await resolveRepositoryPath(path)
  const relativePath = relative(root, targetPath)

  if (
    isAbsolute(relativePath) ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`)
  ) {
    throw new Error('Access denied: path is outside the repository.')
  }

  const fileStats = await stat(targetPath)

  if (!fileStats.isFile()) {
    throw new Error('The specified path is not a file.')
  }

  const content = await readFile(targetPath, 'utf-8')

  const occurrences = content.split(oldText).length - 1

  if (occurrences === 0) {
    throw new Error('The specified oldText was not found in the file.')
  }

  if (!replaceAll && occurrences > 1) {
    throw new Error(
      `Found ${occurrences} occurrences of oldText. Provide more specific text or enable replaceAll.`,
    )
  }

  const updatedContent = replaceAll
    ? content.replaceAll(oldText, newText)
    : content.replace(oldText, newText)

  await writeFile(targetPath, updatedContent, 'utf-8')

  return `Successfully edited ${relative(root, targetPath)}. ${replaceAll ? `Replaced ${occurrences} occurrences.` : 'Replaced one occurrence.'}`
}
