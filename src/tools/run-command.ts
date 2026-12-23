import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { resolve, isAbsolute } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'

const execFileAsync = promisify(execFile)

const DEFAULT_TIMEOUT = 30_000
const MAX_BUFFER = 1024 * 1024

export const runCommandDefinition = {
  type: 'function' as const,
  function: {
    name: 'run_command',
    description:
      'Execute a terminal command inside the current repository and return its output and exit code.',
    parameters: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Executable name, e.g. pnpm, git, or node.',
        },
        args: {
          type: 'array',
          items: { type: 'string' },
          description: 'Arguments passed to the executable.',
        },
      },
      required: ['command', 'args'],
      additionalProperties: false,
    },
  },
}

type RunCommandResult = {
  stdout: string
  stderr: string
  exitCode: number
}

export const runCommandTool = async (
  command: string,
  args: string[],
): Promise<string> => {
  const repositoryRoot = getCurrentRepositoryRoot()

  if (!repositoryRoot) {
    throw new Error('Cannot execute commands: repository root not found.')
  }

  if (!command.trim()) {
    throw new Error('Command cannot be empty.')
  }

  if (isAbsolute(command) || command.includes('/') || command.includes('\\')) {
    throw new Error('Command must be an executable name, not a file path.')
  }

  if (!Array.isArray(args) || !args.every((arg) => typeof arg === 'string')) {
    throw new Error('Command arguments must be an array of strings.')
  }

  try {
    const result = await execFileAsync(command, args, {
      cwd: resolve(repositoryRoot),
      encoding: 'utf-8',
      timeout: DEFAULT_TIMEOUT,
      maxBuffer: MAX_BUFFER,
      windowsHide: true,
      shell: false,
    })

    const output: RunCommandResult = {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: 0,
    }

    return JSON.stringify(output, null, 2)
  } catch (error) {
    const executionError = error as Error & {
      stdout?: string
      stderr?: string
      code?: number | string
      killed?: boolean
      signal?: string
    }

    const exitCode =
      typeof executionError.code === 'number'
        ? executionError.code
        : 1

    const output: RunCommandResult = {
      stdout: executionError.stdout ?? '',
      stderr: executionError.stderr ?? executionError.message,
      exitCode,
    }

    if (executionError.killed) {
      output.stderr += '\nCommand execution timed out.'
    }

    return JSON.stringify(output, null, 2)
  }
}
