import { readdir, realpath } from 'node:fs/promises'
import { resolve, relative, isAbsolute, sep } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'
import { isSensitiveRepositoryPath, resolveRepositoryPath } from './path-guard.js'

export const listFilesDefinition = {
  type: 'function',
  function: {
    name: 'list_files',
    description:
      'List files and directories in a repository directory. When recursive is true, traverse all nested subdirectories in a single tool call. When the user asks for a recursive listing, you MUST set recursive to true.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description:
            'Directory path relative to the repository root. Optional; defaults to the repository root.',
        },
        recursive: {
          type: 'boolean',
          description:
            'Set to true to recursively traverse all subdirectories. Set to false for immediate contents only. If the user requests all files, a recursive listing, or a complete directory tree, set this to true.',
        },
      },
      required: [],
    },
  },
}

const EXCLUDED_DIRECTORIES = ['node_modules', '.git', 'dist']

export const listFilesTool = async (
  path = '',
  recursive = false,
): Promise<string> => {
  const configuredRoot = getCurrentRepositoryRoot()

  if (!configuredRoot) {
    throw new Error('Repository root is not configured.')
  }

  const repositoryRoot = await realpath(configuredRoot)
  const targetDirectory = await resolveRepositoryPath(path, false, configuredRoot)
  const relativePath = relative(repositoryRoot, targetDirectory)

  // Prevent access outside the repository root.
  if (
    isAbsolute(relativePath) ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`)
  ) {
    throw new Error('Access denied: path is outside the repository.')
  }

  const results: string[] = []

  const walkDirectory = async (
    directory: string,
    currentRelativePath: string,
  ): Promise<void> => {
    const entries = await readdir(directory, {
      withFileTypes: true,
    })

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue
      if (isSensitiveRepositoryPath(entry.name)) continue
      if (entry.isDirectory() && EXCLUDED_DIRECTORIES.includes(entry.name)) {
        continue
      }

      const entryPath = currentRelativePath
        ? `${currentRelativePath}/${entry.name}`
        : entry.name

      if (entry.isDirectory()) {
        results.push(`${entryPath}/`)

        if (recursive) {
          await walkDirectory(resolve(directory, entry.name), entryPath)
        }
      } else {
        results.push(entryPath)
      }
    }
  }

  await walkDirectory(targetDirectory, '')

  return results.length ? results.join('\n') : 'The directory is empty.'
}
