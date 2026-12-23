import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { isAbsolute, resolve } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'

const execFileAsync = promisify(execFile)

const DEFAULT_TIMEOUT = 30_000
const MAX_BUFFER = 1024 * 1024
const MAX_STDOUT_LENGTH = 10 * 1024
const MAX_STDERR_LENGTH = 5 * 1024

export const runCommandDefinition = {
  type: 'function' as const,
  function: {
    name: 'run_command',
    description:
      'Execute a terminal command inside the current repository and return stdout, stderr, and exit code.',
    parameters: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Executable name, such as pnpm, git, or node.',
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
  stdoutTruncated: boolean
  stderrTruncated: boolean
}

const truncateOutput = (
  output: string,
  maxLength: number,
): { output: string; truncated: boolean } => {
  if (output.length <= maxLength) {
    return { output, truncated: false }
  }

  return {
    output: `${output.slice(0, maxLength)}\n[Output truncated]`,
    truncated: true,
  }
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

  let rawOutput: {
    stdout: string
    stderr: string
    exitCode: number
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

    rawOutput = {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: 0,
    }
  } catch (error) {
    const executionError = error as Error & {
      stdout?: string
      stderr?: string
      code?: number | string
      killed?: boolean
    }

    rawOutput = {
      stdout: executionError.stdout ?? '',
      stderr: executionError.stderr ?? executionError.message,
      exitCode:
        typeof executionError.code === 'number'
          ? executionError.code
          : 1,
    }

    if (executionError.killed) {
      rawOutput.stderr += '\nCommand execution timed out.'
    }
  }

  const stdout = truncateOutput(
    rawOutput.stdout,
    MAX_STDOUT_LENGTH,
  )

  const stderr = truncateOutput(
    rawOutput.stderr,
    MAX_STDERR_LENGTH,
  )

  const output: RunCommandResult = {
    stdout: stdout.output,
    stderr: stderr.output,
    exitCode: rawOutput.exitCode,
    stdoutTruncated: stdout.truncated,
    stderrTruncated: stderr.truncated,
  }

  return JSON.stringify(output, null, 2)
}
