
import { readdir, readFile, realpath } from 'node:fs/promises'
import {
  resolve,
  relative,
  isAbsolute,
  sep,
  basename,
} from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'
import { isSensitiveRepositoryPath, resolveRepositoryPath } from './path-guard.js'

export const searchFilesDefinition = {
  type: 'function',
  function: {
    name: 'search_files',
    description:
      'Search file contents inside the repository for exact text matches. Return matching file paths, line numbers, and matching lines.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Exact text to search for.',
        },
        path: {
          type: 'string',
          description:
            'Optional file or directory path relative to the repository root. Defaults to the repository root.',
        },
        filePattern: {
          type: 'string',
          description:
            'Optional filename pattern, such as *.ts or *.json.',
        },
        caseSensitive: {
          type: 'boolean',
          description:
            'Whether the search should be case-sensitive. Defaults to false.',
        },
      },
      required: ['query'],
    },
  },
}

const EXCLUDED_DIRECTORIES = ['node_modules', '.git', 'dist']

const matchesFilePattern = (
  fileName: string,
  filePattern: string,
): boolean => {
  const escapedPattern = filePattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.')

  return new RegExp(`^${escapedPattern}$`, 'i').test(fileName)
}

export const searchFilesTool = async (
  query: string,
  path = '',
  filePattern?: string,
  caseSensitive = false,
): Promise<string> => {
  const configuredRoot = getCurrentRepositoryRoot()

  if (!configuredRoot) {
    throw new Error('Repository root is not configured.')
  }

  if (!query.trim()) {
    throw new Error('Search query cannot be empty.')
  }

  const repositoryRoot = await realpath(configuredRoot)
  const targetPath = await resolveRepositoryPath(path, false, configuredRoot)
  const relativeTargetPath = relative(repositoryRoot, targetPath)

  if (
    isAbsolute(relativeTargetPath) ||
    relativeTargetPath === '..' ||
    relativeTargetPath.startsWith(`..${sep}`)
  ) {
    throw new Error('Access denied: path is outside the repository.')
  }

  const results: string[] = []

  const searchFile = async (filePath: string): Promise<void> => {
    try {
      const content = await readFile(filePath, 'utf-8')
      const lines = content.split(/\r?\n/)

      const searchQuery = caseSensitive ? query : query.toLowerCase()

      for (let index = 0; index < lines.length; index++) {
        const line = lines[index]

        const searchableLine = caseSensitive
          ? line
          : line?.toLowerCase()

        if (searchableLine?.includes(searchQuery)) {
          const relativeFilePath = relative(repositoryRoot, filePath)

          results.push(
            `${relativeFilePath}:${index + 1}: ${line?.trim()}`,
          )
        }
      }
    } catch {
      // Skip files that cannot be read.
    }
  }

  const searchDirectory = async (directoryPath: string): Promise<void> => {
    const entries = await readdir(directoryPath, {
      withFileTypes: true,
    })

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue
      if (isSensitiveRepositoryPath(entry.name)) continue
      if (
        entry.isDirectory() &&
        EXCLUDED_DIRECTORIES.includes(entry.name)
      ) {
        continue
      }

      const entryPath = resolve(directoryPath, entry.name)

      if (entry.isDirectory()) {
        await searchDirectory(entryPath)
        continue
      }

      if (!entry.isFile()) {
        continue
      }

      if (
        filePattern &&
        !matchesFilePattern(entry.name, filePattern)
      ) {
        continue
      }

      await searchFile(entryPath)
    }
  }

  const targetEntries = await readdir(targetPath, {
    withFileTypes: true,
  }).catch(() => null)

  if (!targetEntries) {
    const targetFileName = basename(targetPath)

    if (filePattern && !matchesFilePattern(targetFileName, filePattern)) {
      return 'No matching files found.'
    }

    await searchFile(targetPath)
  } else {
    await searchDirectory(targetPath)
  }

  return results.length
    ? results.join('\n')
    : 'No matches found.'
}
