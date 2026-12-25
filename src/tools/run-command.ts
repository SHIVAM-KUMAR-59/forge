import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { isAbsolute, resolve } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'

const execFileAsync = promisify(execFile)

const DEFAULT_TIMEOUT = 30_000
const MAX_BUFFER = 1024 * 1024
const MAX_STDOUT_LENGTH = 10 * 1024
const MAX_STDERR_LENGTH = 5 * 1024
const commandEnvironment = (): NodeJS.ProcessEnv => Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !/(?:API[_-]?KEY|TOKEN|PASSWORD|SECRET|CREDENTIAL|PRIVATE[_-]?KEY|ACCESS[_-]?KEY)/i.test(key)),
)
let permissionCheck: ((command: string, args: string[]) => Promise<boolean>) | null = null
export const setCommandPermissionCheck = (check: ((command: string, args: string[]) => Promise<boolean>) | null): void => { permissionCheck = check }
const needsApproval = (command: string, args: string[]): boolean => {
  const text = [command, ...args].join(' ').toLowerCase()
  return /^(rm|rmdir|unlink|shred|mkfs|dd|sudo|mv|cp|truncate|chmod|chown)$/.test(command.toLowerCase()) || /\bgit\s+(reset|clean|checkout\s+--|restore\s+--worktree)|\bfind\b.*(?:-delete|-exec\s+rm)|\b(pnpm|npm|yarn)\s+(install|add|remove|uninstall)\b/.test(text)
}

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
  if (args.some(arg => /(?:^|[^a-z0-9])(?:\.env(?:\.[^\s/\\]*)?|\.aws|\.ssh|\.npmrc|\.pypirc|credentials?(?:\.[^\s/\\]*)?|secrets?(?:\.[^\s/\\]*)?|token\.json|service-account\.json|id_(?:rsa|ed25519)|[^\s/\\]*\.(?:pem|key|p12|pfx))(?:$|[^a-z0-9])/i.test(arg))) {
    throw new Error('Access denied: commands may not target protected credential paths.')
  }
  if (needsApproval(command, args) && (!permissionCheck || !(await permissionCheck(command, args)))) {
    throw new Error('Permission denied: this command requires explicit user approval.')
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
      env: commandEnvironment(),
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
